// Cube physics and a solver that finds the clicks that beat a level.
//
// Numbers and rules come from decompilations of GD 2.2's own physics (sources in CLAUDE.md),
// checked against the user's recordings where noted there. GD runs 240 physics steps a second;
// velocities are in units per 1/60 s "frame". Per step: x moves dt = 0.25 frames, y moves
// dts = 0.225 frames (GD's 0.9 slow factor on vertical motion).
(function (GD) {
  "use strict";
  const O = (typeof module !== "undefined" && typeof require !== "undefined") ? require("./objects.js") : GD;
  // dual mode (two players, one button) lives in lib/dual.js; the browser loads it as GD.dualStep
  const D = (typeof module !== "undefined" && typeof require !== "undefined") ? require("./dual.js") : GD;
  // (2026-11-24 morning to evening the sim kept a released air press until landing -- wrong, see below and PHYSICS.md.)
  // The cube on landing, GD's rule (2026-11-24, replacing the long buffer): m_jumpBuffered is a LEVEL -- set by pushButton, cleared by
  // releaseButton -- and the cube's jump gate reads it twice a tick, so a press still down on the tick BEFORE the landing
  // tick jumps (one tick of grace) and a press released in the air does nothing (gdsolver's step.hpp, from GD's
  // disassembly; seen in the user's GDLM 67 run, 18-58-15.mkv: three released presses 14-44 ticks before a landing, the
  // cube sat on the ground every time). GDLM_LANDBUF=old: the long buffer (falling until landing, rising 40 ticks);
  // =<ticks>: a countdown, for measuring. PHYSICS.md "Landing buffer".
  const LB_ENV = typeof process !== "undefined" && process.env ? process.env.GDLM_LANDBUF : undefined;
  const LB_GD = LB_ENV == null || LB_ENV === "" || LB_ENV === "gd";
  const LANDBUF = LB_GD ? 0 : LB_ENV === "old" ? Infinity : +LB_ENV;
  const LANDRISE = LANDBUF === Infinity ? 40 : LANDBUF;
  // A cube that LANDED ON THE GROUND last tick jumps no sooner than the tick after (GD: land t164, the held re-jump at t165
  // -- gdsolver's rig, a press at t60 held: jump t61, land t164, jump t165; the user's held bounce on GDLM 67, 18-58-15.mkv
  // 244.2 s: a hop every 104-105 ticks, the sim's was 103). Ground plane only: on blocks it broke an official attempt
  // line. GDLM_LANDWAIT=0 turns it off, =all applies it to every landing (measuring). PHYSICS.md "Landing buffer".
  // a move, rotate, scale or follow trigger saved without a duration (key 10) acts at once: GD leaves a 0 out of the file (Acid #2 127028328 in GD, 2026-12-29: an orb whose rotate triggers have
  // none stands at 5 or 0 degrees, never between; its scale trigger has it small on its first tick). GDLM_NODUR=old = 0.5 s
  const NODUR = typeof process !== "undefined" && process.env && process.env.GDLM_NODUR === "old" ? 0.5 : 0;
  const LW_ENV = typeof process !== "undefined" && process.env ? process.env.GDLM_LANDWAIT : undefined;
  const EXP_LW = LW_ENV === "0" ? "" : LW_ENV === "all" ? "all" : "ground";

  // index: 0 = 0.5x, 1 = 1x, 2 = 2x, 3 = 3x, 4 = 4x. x = units per frame.
  const SPEEDS = [
    { name: "0.5x", x: 0.7 * 5.980002, yStart: 10.620032, g: 0.940199 },
    { name: "1x", x: 0.9 * 5.77000189, yStart: 11.1800318, g: 0.958199024 },
    { name: "2x", x: 1.1 * 5.870002, yStart: 11.420032, g: 0.957199 },
    { name: "3x", x: 1.3 * 6.000002, yStart: 11.230032, g: 0.961199 },
    { name: "4x", x: 1.6 * 6.000002, yStart: 11.230032, g: 0.961199 },
  ];
  const KA4 = { 0: 1, 1: 0, 2: 2, 3: 3, 4: 4 }; // level header start speed -> SPEEDS index
  // GD 2.2's jump snap (PlayerObject::checkSnapJumpToObject; PHYSICS.md "Jump snap"): a cube landing on a block a standard
  // jump from the solid block it took off from (side: dx, +30 up; far: dx, -30; near: dx, +60, gravity-relative) has its x
  // moved toward the new block's x plus the take-off offset, at most max (1, or 2 at 2x / 3x). Per SPEEDS index; side is 90
  // for a mini player at 1x-3x. Checked step by step on 21 main levels in the user's GD 2.2091 (probe mod, 2026-11-26).
  // a plain copy of the GDLM_* environment, not process.env itself: every process.env read goes through node's getenv
  // interceptor (~0.3-1 us), and step() reads it ~40 times a tick -- 30-40% of a stepgen piece's physics time (PERF.md
  // "process.env in the tick", 2026-12-15). Taken again by every makeWorld, run and solve, so a tool or test that sets an env
  // switch before building / running a world still sees it.
  const envSnap = () => { const o = {}; if (typeof process !== "undefined" && process.env) for (const k of Object.keys(process.env)) if (k.charCodeAt(0) === 71 && k.startsWith("GDLM_")) o[k] = process.env[k]; return o; };
  let ENV = envSnap(), envAt = 0;
  // run() takes it again at most every 50 ms (a stepgen piece makes ~2400 runs: 114 us each snapshot otherwise)
  const envFresh = () => { const t = Date.now(); if (t - envAt > 50) { ENV = envSnap(); envAt = t; } };
  const SNAP_ON = ENV.GDLM_SNAP !== "0";
  // the cube's foot margin on a block top (gdsolver's port of collidedWithObjectInternal: 10, flying modes 6): it lands when
  // its feet before OR after this tick's move are at most LAND below the top. Was a flat 15 on the feet after the move,
  // which put Stereo Madness's cube on a slab 14.6 above its feet where the game kills it. GDLM_LAND=0 = the old rule
  const LAND = ENV.GDLM_LAND === "0" ? 0 : +(ENV.GDLM_LAND || 10);
  // GD keeps the position as a 32-bit float; GDLM_F32X=0 = the old double x
  const F32X = ENV.GDLM_F32X !== "0";
  // ... the height too, 90 over ours (sky highway 150404577 in GD, 2026-12-29: 0.02 off after 28,800 ticks without it, a ceiling slope met a tick late, and the way lost 600 ticks on).
  // GDLM_F32Y=0 = the old double y
  const F32Y = ENV.GDLM_F32Y !== "0", yStep = (y, d) => F32Y && d ? Math.fround(y + 90 + d) - 90 : y + d;
  const LJ_OLD = ENV.GDLM_LANDJUMP === "old";
  // MEASURED 2026-12-12 (GDLM 114 slope lab, stations 5 / 6; Clubstep's GD death at 10.4 s): a release on the tick the cube
  // lands does NOT jump, on flat ground or a slope -- the old grace ("down on the tick before still jumps") is off; =1 = the old rule
  const LB_GRACE = ENV.GDLM_LBGRACE === "1";
  // MEASURED 2026-12-12 (GDLM 114 slope lab stations 1 / 2, TowerOfSkill's and The Journey's GD runs): a cube jumping while it
  // stands on a rising slope leaves faster than yStart: +0.741 on 45 deg, +0.400 on the 2:1 slope at 1x; at 0.5x a
  // quarter of the launch like the rest (HALFJUMP below). GDLM_SLOPEJUMP=0 = off
  const SPIDER_RED = +(ENV.GDLM_SPIDERRED || 1.34);
  const SLOPE_JUMP = ENV.GDLM_SLOPEJUMP !== "0";
  const MINI_SLOPE_JUMP = ENV.GDLM_MINISLOPEJUMP !== "0";
  const SLOPE_JUMP_RIDE = ENV.GDLM_SLOPEJUMPRIDE !== "0";
  // a cube landing where two rising slopes meet stands on the higher of their two lines (the next one's drawn on before its foot) and jumps by
  // that slope (The Journey 114044570 in GD, 2026-12-25, ticks 9328-9329: 80.178, then 10.833). GDLM_TWOSLOPES=0 = by the first one met
  const TWOSLOPES = ENV.GDLM_TWOSLOPES !== "0";
  // two blocks landed on at once: when the jump snap of the first moves him clear of the other, that other one is neither compared nor remembered
  // for the next snap (3325797 in GD, 2026-12-25, ticks 15331 and 15444: a unit too far on without it). GDLM_SNAPOFF=0 = both are
  const SNAPOFF = ENV.GDLM_SNAPOFF !== "0";
  // at 0.5x a full-size cube's jump off a slope takes the quarter of the launch too: +0.597 on 45 degrees (25886024 in GD, 2026-12-25, tick
  // 10150: 11.217); the +0.21 read off The Journey was a slope piece scaled down to a third of that rise. GDLM_HALFJUMP=0 = that sample for all
  // GDLM_ROBOTDOWN=0 = a robot turned upright under a falling ceiling slope is let through its line (28794068 in GD, 2026-12-25, ticks 6493-6498)
  const ROBOTDOWN = ENV.GDLM_ROBOTDOWN !== "0", HALFJUMP = ENV.GDLM_HALFJUMP !== "0";
  const SLOPE_JUMP_ADD = { "1x": { 1: 0.741, 0.5: 0.4 }, "0.5x": { 1: 0.21 } };
  const CEIL_OLD = ENV.GDLM_CEILSLOPE === "old";   // a ship under a ceiling slope: the old corner rule (slopeBottom)
  const RING_KEEP = ENV.GDLM_RING_KEEP === undefined ? 1 : +ENV.GDLM_RING_KEEP;   // orb flag ticks after a release (step())
  // a turned hazard against the player's box turned by its spin (GD's two-way OBB test); GDLM_OBB_PLAYER=0 = unturned player
  const OBB_PLAYER = ENV.GDLM_OBB_PLAYER !== "0";
  const SNAP_PAT = [
    { max: 1, near: 60, far: 120, side: 90 }, { max: 1, near: 90, far: 150, side: 120 },
    { max: 2, near: 120, far: 195, side: 150 }, { max: 2, near: 135, far: 225, side: 180 }, { max: 1, near: 90, far: 150, side: 120 },
  ];

  const C = {
    TPS: 240, DT: 0.25, DTS: 0.225, MAX_FALL: 15, PAD: 16,
    SIZE: 30, INNER: 9, SNAP: 15, START_X: 0, SPEEDS,
    // ship (gdp updateJump / gdsolver ship_params): fixed gravity, hold/release factors, limits
    SHIP_G: 0.958199, SHIP_UP: 8, SHIP_DOWN: -6.4, FLY_SNAP: 6, CORRIDOR: 300,
    SIMULATED_MODES: ["cube", "ship", "ball", "ufo", "wave", "robot", "spider", "swing"],
    // the other modes, from gdsolver's measured model (MIT): UFO flap speed, robot hover ticks,
    // wave contact box / kill box / band clamp, spider box
    UFO_FLAP: 7, ROBOT_HOVER: 67, WAVE_HALF: 5, WAVE_KILL: 1.5, WAVE_FACE_KILL: 3, WAVE_CLAMP: 10, SPIDER_HALF: 13.5,
  };
  C.SPEED = SPEEDS[1].x * 60; // units/s at 1x (311.58), for display

  // pieceWorld: the same world, for a loop that builds thousands of small ones (lib/planreplay.js): the environment is taken again
  // at most every 50 ms, as run() does, not for each world
  function pieceWorld(objects, header) { envFresh(); envHeld = true; try { return makeWorld(objects, header); } finally { envHeld = false; } }
  let envHeld = false;
  // "Passable" (key 134) on a solid: a player goes through it from the front and from below like the breakable 143, and stands on it from the
  // side he falls to (SAMMAN's ball turns on the underside of a passable column at 3375). Before: no collision at all.
  const PASSLAND = ENV.GDLM_PASSLAND !== "0";
  const SAWFLIP2 = ENV.GDLM_SAWFLIP2 !== "0", SAWROUND = ENV.GDLM_SAWROUND !== "0";
  function makeWorld(objects, header, fx) {
    if (!envHeld) ENV = envSnap();
    const items = [];
    let maxX = 0, maxY = 0;
    objects.forEach((o, i) => {
      const d = O.objInfo(o.id);
      maxX = Math.max(maxX, o.x); maxY = Math.max(maxY, o.y);
      const hb = O.hitbox(o);
      if (!hb || d.kind === "unknown" || d.kind === "decoration" || d.kind === "trigger") return;
      // per-object editor flags: 121 "No Touch" (no collision at all), 134 "Passable" (a solid
      // you go through). ASSUMED key numbers, from memory of the format.
      const pr = o.props || {};
      if (pr["121"] === "1" || (pr["134"] === "1" && d.kind === "solid" && !PASSLAND)) return;
      // a saw's reach is its radius x max(scaleX, scaleY) (GJBaseGameLayer::playerCircleCollision, via gdsolver)
      // every item gets the same fields in the same order (one hidden class: step() reads b.kind / b.x0 ... of a mixed list
      // of items on every tick, and items of several shapes sent those reads through V8's slow generic lookups; PERF.md
      // "One state shape"). Fields a later pass fills (dyn, reach, rots, secCheck, secLo, secHi, and where nearDyn moved it) start undefined.
      const it = { i, o, d, kind: d.kind, q: O.quarter(o), r: sawR(o, d) * Math.max(...O.scaleOf(o)), rneg: false, oneway: !!d.oneway || (d.kind === "solid" && pr["134"] === "1"),
        x0: hb.x0, x1: hb.x1, y0: hb.y0, y1: hb.y1, obb: hb.obb, rise: undefined, ceil: undefined, down: undefined, up: undefined,
        groups: undefined, trap: undefined, coin: undefined, dyn: undefined, reach: undefined, rots: undefined, secCheck: undefined,
        secLo: undefined, secHi: undefined, yc: 0, syLo: undefined, syHi: undefined, _mx: undefined, _my: undefined, _mv: undefined, mx: undefined, my: undefined, ty: undefined };
      for (const k in hb) if (!(k in it)) it[k] = hb[k];
      // ... and a flip turns that side's scale negative: a saw scaled (not 1) and flipped both ways has a NEGATIVE radius, -the smaller scale. GD's box-against-circle test then never holds straight above,
      // below or beside it (distance <= half + radius), only past a corner of his box, where the radius is squared (Firework 75206202 in GD, saw 184 at 1.51: run18ac 3140-3146 a spider straight below
      // it, 4 deep, lives; run18ah 3134 one 26.9 to its left dies at 30.10 from it, of 30.80; 31.51 lives in both). With "Fix Radius Collision" as any saw (RNEGFIX). GDLM_SAWFLIP2=0 = as any saw
      if (SAWFLIP2 && it.r && pr["4"] === "1" && pr["5"] === "1") { const [a, b] = O.scaleOf(o); if (a !== 1 || b !== 1) { it.rneg = true; it.r = sawR(o, d) * Math.min(a, b); } }
      // a saw stretched one way is round all the same, with the larger scale for its radius: its box is the one round that circle (purple guy 152693010 in GD, 3650: saw 1705, 2.45 wide and 1 tall, its
      // circle 79.1, a robot 79.0 above and beside it dies). GDLM_SAWROUND=0 = only where the stretched box is met too
      if (SAWROUND && it.r && !hb.obb) { const [a, b] = O.scaleOf(o); if (a !== b) { const cx = (hb.x0 + hb.x1) / 2, cy = (hb.y0 + hb.y1) / 2; it.x0 = cx - it.r; it.x1 = cx + it.r; it.y0 = cy - it.r; it.y1 = cy + it.r; } }
      if (d.kind === "slope") {
        // a turned slope is the slope whose square corner sits where the turn puts it: take the
        // corner of the unturned, flipped slope (plain "/" has it bottom-right), turn it clockwise
        // q quarters (BR -> BL -> TL -> TR), read the flips back. Half a turn = both flips. The
        // hitbox (hb) is already turned, so a 2:1 slope turned a quarter rises 2 per 1 (UNCHECKED
        // in the game for quarter turns; Dash's swing part has 1744 at 90)
        let cx = o.flipX ? 0 : 1, cy = o.flipY ? 1 : 0;           // corner: x 1 = right, y 1 = top
        for (let k = 0; k < it.q; k++) [cx, cy] = [cy === 0 ? 0 : 1, cx === 0 ? 1 : 0];
        const fx = cx === 0, fy = cy === 1;
        {
          it.rise = (hb.y1 - hb.y0) / (hb.x1 - hb.x0);
          if (fy) { it.ceil = true; it.down = fx ? -1 : 1; } // a ceiling slope: its underside goes down to the right (down 1) or up
          else it.up = fx ? -1 : 1;
        }
      }
      it.groups = groupsOf(o);
      if (TRAP_COUNTS.has(objects.length) && TRAPS.has(o.id + "@" + o.x + "," + o.y + "#" + objects.length)) it.trap = true;   // see TRAPS (frames: matched before turning)
      if (d.coin) it.coin = true;   // a secret coin (PHYSICS.md "Coins"): collected into s.coins by touch
      items.push(it);
    });
    const trig = readTriggers(objects, fx);
    markLive(trig, items, objects);
    // objects a move or toggle reaches are tested where they are at the time (dynamic), not from the
    // static columns
    const moved = new Map();  // group -> how far a move can take it in x
    // where each group's objects are (any object, decoration and triggers too: a rotate's centre
    // is often an invisible one; a move-to-target's target too)
    const byGroup = new Map();
    for (const o of objects) for (const g of groupsOf(o)) { if (!byGroup.has(g)) byGroup.set(g, o); }
    // a group's parent (key 274: the groups this object is the parent of) is its centre in GD, not its first object (GLUNGUS's
    // saw ring, group 83 turned about 83: GD probe watch 2026-12-16 put the saw 5 units off the sim's until the parent was
    // used). GDLM_GPARENT=old = the first object
    if (ENV.GDLM_GPARENT !== "old") for (const o of objects) if (o.props && o.props["274"]) for (const g of String(o.props["274"]).split(".")) if (+g) byGroup.set(+g, o);
    // a centre group with several objects and no parent is no centre: each object turns in place (37187779 in GD, 2026-12-25: 16 thorns in three
    // groups turned about their own group; its ship dies on tick 18061 with this rule and flew on with the first object as the centre).
    // GDLM_CENTREONE=0 = the first object
    const many = new Set();
    if (ENV.GDLM_CENTREONE !== "0") {
      const seen = new Set(), parents = new Set();
      for (const o of objects) { for (const g of groupsOf(o)) (seen.has(g) ? many : seen).add(g); if (o.props && o.props["274"]) for (const g of String(o.props["274"]).split(".")) parents.add(+g); }
      for (const g of parents) many.delete(g);
    }
    // a group only a touch trigger (1595) switches counts too: 40937291 in GD, tick 8739 (2026-12-28): the press switched the spike off and the play cleared the level;
    // the simulation switched the group and left the spike solid. GDLM_TOUCHDYN=0 = as before
    const TOUCHDYN = ENV.GDLM_TOUCHDYN !== "0";
    for (const t of trig.list) if (t.kind === "move" || t.kind === "toggle" || t.kind === "ring" || TOUCHDYN && t.kind === "touchreg" || t.kind === "icount" || t.kind === "count" || t.kind === "rotate" || t.kind === "follow" || t.kind === "scale" || t.kind === "area" || t.kind === "pfollow" || t.kind === "afollow" || t.kind === "kfanim") {
      const m = moved.get(t.group) || { dx: 0, rot: [] };
      if (t.kind === "kfanim") m.dx += t.ext + 30;
      if (t.kind === "move") {
        // easing can overshoot; a lock follows the player anywhere; a target: as far as it is (x1.5) plus slack
        const c = byGroup.get(t.tcenter || t.group), g = byGroup.get(t.target);
        // a move to target on the y axis only (key 101 = 2: tools/followportal.js's portals that follow the player's row)
        // never moves in x: it was 1e9, so every follow portal sat in every column's dynamic list and made any edit's
        // influence (lib/incsolve.js) the whole level
        m.dx += t.lockX || (t.target !== undefined && t.tmode !== 2 && (t.tplayer || !g || !c)) ? 1e9 : t.target !== undefined ? (t.tmode === 2 ? 0 : Math.abs(g.x - c.x) * 1.5 + 300) : Math.abs(t.dx) * 1.5;
      }
      if (t.kind === "follow" || t.kind === "afollow") m.dx += 1e9;   // follows another group's moves (or the player): anywhere
      if (t.kind === "area") { bindAreaEdits(trig.list, t); m.dx += Math.max(Math.abs(t.xy ? t.mx : t.dist), ...(t.edits || []).map(e => Math.abs((t.xy ? e.set.mx : e.set.dist) || 0))) + 30; (m.area = m.area || []).push(t); }
      if (t.kind === "rotate" || t.kind === "scale") m.rot.push(t);
      moved.set(t.group, m);
    }
    for (const t of trig.list) if (t.kind === "area" && t.center && byGroup.has(t.center)) { const c = byGroup.get(t.center); t.acx = c.x; t.acy = c.y; t.acgroups = groupsOf(c); }
    // a newer rotation of the same group about the same centre stops the one still running where it is; they do not add up (Forest #2 86517581 in GD, 2026-12-29, two orbs
    // watched every tick, ticks 8440-9240: 30 degrees over 2 s, then -30 after 1.55 s: it turns back from 11.85). Two that fire on one tick still add up (UNMEASURED).
    // GDLM_ROTNEW=0 = all add up
    if (ENV.GDLM_ROTNEW !== "0") { const by = new Map(); for (const t of trig.list) if (t.kind === "rotate") { const k = t.group + "/" + (t.center || 0); if (!by.has(k)) by.set(k, []); by.get(k).push(t); }
      for (const L of by.values()) if (L.length > 1 || L[0].multi) for (const t of L) if (!(t.dur <= 0)) t.riv = L; }
    for (const t of trig.list) if ((t.kind === "rotate" || t.kind === "scale") && t.center && !many.has(t.center) && byGroup.has(t.center)) {
      const c = byGroup.get(t.center); t.cx = c.x; t.cy = c.y; t.cgroups = groupsOf(c);
    }
    let moveReach = 0;
    for (const m of moved.values()) moveReach = Math.max(moveReach, m.dx);
    // the rotate / scale triggers that turn an object of these groups, in the trigger list's order (null = none); by group,
    // not a walk over every trigger for every object (on the full Hellgate that walk was half of makeWorld)
    const turnBy = new Map();
    for (const t of trig.list) if (t.kind === "rotate" || t.kind === "scale") { if (!turnBy.has(t.group)) turnBy.set(t.group, []); turnBy.get(t.group).push(t); }
    const turnsOf = gs => {
      const hit = gs.filter((g, i) => turnBy.has(g) && gs.indexOf(g) === i);
      return !hit.length ? null : hit.length === 1 ? turnBy.get(hit[0]).slice() : hit.flatMap(g => turnBy.get(g)).sort((a, b) => a.k - b.k);
    };
    // a touch trigger moves with its groups, and is touched where it is now: Forest #2 (86517581 in GD, 3280) has a move trigger with "touch" inside each
    // of its floating platforms, 149 over the place it was built at; the platform sinks as the cube comes down on it. GDLM_TOUCHMOVE=0 = where it was built
    if (TOUCHMOVE) for (const t of trig.list) if (t.touch && t.groups && t.groups.some(g => moved.has(g))) {
      const o = objects[t.i], gs = t.groups.filter(g => moved.has(g)); let r = 0;
      for (const g of gs) { const m = moved.get(g); r += m.dx; for (const u of m.rot) if (u.cx !== undefined) r += Math.hypot(o.x - u.cx, o.y - u.cy) * (u.kind === "scale" ? Math.max(1, Math.abs(u.sx), Math.abs(u.sy)) : 1) + moveReach; }
      t.mv = { o, gs, rots: turnsOf(gs), r: r + Math.hypot(t.hw, t.hh) + 40 };
    }
    const piece = AREAPIECE && AREAPARENT && !fx && trig.area ? pieceReach(objects, trig, moved) : null;
    const dyn = [];
    for (const b of items) {
      const gs = b.groups.filter(g => moved.has(g)), pr = piece ? piece(b.o) : 0;
      if (!gs.length && !pr) continue;
      b.dyn = true; let rx = pr;
      for (const g of gs) {
        rx += moved.get(g).dx;
        // turning about a centre: anywhere on that circle (plus the centre's own moves)
        for (const t of moved.get(g).rot) if (t.cx !== undefined) rx += Math.hypot(b.o.x - t.cx, b.o.y - t.cy) * (t.kind === "scale" ? Math.max(1, Math.abs(t.sx), Math.abs(t.sy)) : 1) + moveReach;
      }
      b.reach = [b.x0 - rx, b.x1 + rx];
      b.rots = turnsOf(b.groups);
      dyn.push(b);
    }
    // every object (decoration too) a trigger moves, turns or toggles, for drawing (posedObjects)
    const posed = [];
    objects.forEach((o, i) => {
      const gs = groupsOf(o);
      if (!gs.some(g => moved.has(g)) && !(piece && piece(o))) return;
      posed.push({ i, o, groups: gs, rots: turnsOf(gs) });
    });
    const cols = new Map();
    // GD's collision sections: the player is tested only against objects whose CENTRE lies in its own 100-unit x section or
    // the next one either side (GJBaseGameLayer::checkCollisions: sections xs-1..xs+1, addToSection by m_positionX), unless
    // the object has "extended collision" (key 511). So a long scaled strip kills only near its middle: oSiriS's and LiniX
    // Land's 3610 floor strips (GD run 2026-12-09: the player rides through them). Only big solids / hazards / slopes
    // reach past that range, so only they get a limit. GDLM_SECTIONS=0 = off. Y sections: just below.
    let secCull = false, ySec = false;
    // Y sections: a level with "dynamic level height" on (kA37) is cut into cells 100 high too (GD's y is ours + 90, a coordinate up to 0 is
    // cell 0), so an object counts only while the player is in its cell or one next to it, and the walk of a tick goes column by column and
    // up inside each. 152430888 in GD, 2026-12-25, tick 8389: a teleport 900 up, and the spider and 0.5x portals at its exit wait a tick.
    // GDLM_YSEC=0 = one row
    if (ENV.GDLM_YSEC !== "0" && !fx && /(?:^|,)kA37,1(?:,|;|$)/.test(header || "")) for (const b of items) {
      const yc = b.yc = yCell(b.o.y), lo = (yc - 1) * 100 - 90, hi = (yc + 2) * 100 - 90;
      ySec = true;
      if (!b.dyn && !(b.o.props && b.o.props["511"] === "1") && (b.y0 < lo + 20 || b.y1 > hi - 20)) { b.syLo = yc <= 1 ? -Infinity : lo; b.syHi = hi; }
    }
    if (ENV.GDLM_SECTIONS !== "0") for (const b of items) {
      if (!(b.kind === "solid" || b.kind === "hazard" || b.kind === "slope") || (b.o.props && b.o.props["511"] === "1")) continue;
      if (b.dyn) { b.secCheck = true; continue; }
      // a centre exactly on a section's line belongs to the section BEFORE it (152803582 in GD, 2026-12-25, tick 7749: a floor strip 360 wide with
      // its centre at 13200 is lost at 13300, not 13400; one strip measured). GDLM_SECEDGE=0 = the section after it
      const sec = b.o.x > 0 ? (ENV.GDLM_SECEDGE !== "0" ? Math.max(0, Math.ceil(b.o.x / 100) - 1) : Math.floor(b.o.x / 100)) : 0, lo = Math.max(0, sec - 1) * 100, hi = (sec + 2) * 100;
      // the player touches with his box, up to 20 to each side, but counts by his middle: a strip that starts just inside the line is not there for him yet either (Astro 139882519 in GD, 2026-12-30:
      // a strip from 14804.7, its middle at 14955, kills the ball on 10800, his first tick past 14800, not 10 earlier). GDLM_SECNEAR=0 = only what reaches 20 past the line
      const near = ENV.GDLM_SECNEAR !== "0" ? 20 : -20;
      if (b.x0 < lo + near || b.x1 > hi - near) { b.secLo = sec <= 1 ? -Infinity : lo; b.secHi = hi; secCull = true; }
    }
    for (const b of items) {
      if (b.dyn) continue;
      for (let c = Math.floor(b.x0 / 30); c <= Math.floor(b.x1 / 30); c++) {
        if (!cols.has(c)) cols.set(c, []);
        cols.get(c).push(b);
      }
    }
    const m = /(?:^|,)kA4,(\d+)/.exec(header || "");
    const startSpeed = m ? (KA4[m[1]] !== undefined ? KA4[m[1]] : 1) : 1;
    const start = startOf(header);
    // Level settings "spawn group" (header kA36): GD spawns the player at the height of that group's 38xx marker
    // (3801 / 3802 / 3805 / 3817 seen). Checked 2026-12-08 on 4 rated levels hands-off in GD (LABS.md "rated ladder
    // starts"): the player starts at the marker's y (game y = y + 90), its x stays the level's start x. Other 38xx ids
    // are a guess. GDLM_SPAWNGROUP=0 = off.
    let spawnY = null;
    if (ENV.GDLM_SPAWNGROUP !== "0") {
      const g = (/(?:^|,)kA36,(\d+)/.exec(header || "") || [])[1];
      if (g && g !== "0") {
        const inG = o => o.props && o.props[57] && String(o.props[57]).split(".").includes(g);
        // no 38xx marker in the group: any object of it (Acid #4 / Necrus 105524765: group 1 is one hidden no-touch block
        // at y 615, and GD spawned the player at 615 -- ladder starts lab, 2026-12-13). GDLM_SPAWNANY=0 = markers only
        const mk = objects.find(o => o.id >= 3800 && o.id < 3900 && inG(o)) || (ENV.GDLM_SPAWNANY !== "0" ? objects.find(inG) : null);
        if (mk) spawnY = +mk.y;
      }
    }
    // GD 2.2's level setting "Fix Gravity Bug" (LevelSettingsObject m_fixGravityBug, PlayerObject +0x561): with it on,
    // PlayerObject::playerIsFallingBugged mirrors its upside-down threshold (-2g < vy, not 2g < vy; gdsolver dp/upd.hpp
    // fallingBugged). Its header key is ASSUMED kA32 (GD's level-string docs, from memory -- not checked against the game):
    // the official levels and the user's own levels have no kA keys past kA11, our DEFAULT_HEADER writes kA32,1. Measured
    // effect: an upside-down ship / UFO pulls the 0.8 / 0.4 gravity in our levels (auto lab v10 / v13 probe logs) and the
    // 1.2 / 0.6 one below 2g in the mains and the user's runs (6 logs, ~2000 ticks). GDLM_FIXGRAV=0|1 forces it.
    const fixGrav = ENV.GDLM_FIXGRAV === "1" ? true : ENV.GDLM_FIXGRAV === "0" ? false : /(?:^|,)kA32,1(?:,|;|$)/.test(header || "");
    // "Fix Radius Collision" (kA39, LevelSettingsObject +0x1cf, read by GJBaseGameLayer::playerCircleCollision; gdsolver
    // dp/object.hpp hazardHit): with it on, a saw hits when the centre distance < half the player's width + its radius
    // (a circle round the player); off, the player's rect against the circle. Our DEFAULT_HEADER writes kA39,1; of the
    // mains only Dash sets it. The room-mover lab clear (2026-11-27) passes a saw at 29.2 from its centre (15 + 12 = 27)
    // that the rect test kills (PHYSICS.md "Fix Radius Collision"). GDLM_FIXRADIUS=1 / 0 forces it.
    const fixRadius = ENV.GDLM_FIXRADIUS === "1" ? true : ENV.GDLM_FIXRADIUS === "0" ? false : /(?:^|,)kA39,1(?:,|;|$)/.test(header || "");
    // ASSUMED, not confirmed: going far above everything in the level counts as a death
    // time warps (id 1935): x -> the time scale from there on (warpAt), only in a level that has one
    // a warp in a group (key 57) acts only while none of its groups is toggled off (lib/lives.js's respawn slow-down)
    // one marked "spawn triggered" (62) or "touch triggered" (11) does not act where it stands: Strange #3 99230232's 0.75x at x 15 is called when the player dies (1812), and GD
    // plays on at full speed (2026-12-29, tick 16). What calls one alive is not followed. GDLM_WARPSPAWN=0 = by its x
    const warpL = objects.filter(o => o.id === 1935 && !(WARPSPAWN && o.props && (o.props["62"] === "1" || o.props["11"] === "1"))).map(o => ({ x: o.x, mod: (o.props && o.props["120"] !== undefined) ? +o.props["120"] : 1,
      groups: o.props && o.props["57"] ? String(o.props["57"]).split(".").map(Number) : null })).sort((a, b) => a.x - b.x);
    // STATIC CAMERA (1914) on the Y axis: GD's flying band follows the camera (see staticBand); x-crossing ones only
    // (no channel 170, not an exit 110, axis 101 != 1 = X only), each to its target group's y (key 71) over key 10 s
    // An exit (110) or an x-only one (101) ends the y hold (tools/camhold.js ends its holds with an exit; ASSUMED: the band is the
    // portal's again after it -- the static camera lab showed the view's y back on the player, not the band)
    const aimOf = o => {   // the camera's target, when a trigger can move it: where it is gets read as the player goes (staticAim)
      const gs = STATICTGT ? groupsOf(o) : [];
      return gs.length && trig.list.some(t => MOVERS.has(t.kind) && gs.includes(t.group)) ? { o, gs, rots: turnsOf(gs) } : null; };
    // one that is TOUCHED (key 11) or spawned (62) acts when it fires, not when its x is passed: GRIEF's (149992717, x 49425) lies at the exit of the
    // teleport at x 49432, and taken by its x it carried the band 840 down on the step before he reached the teleport. GDLM_CAMTOUCH=0 = all by x
    const camFired = o => CAMTOUCH && (o.props["11"] === "1" || o.props["62"] === "1");
    const camOf = list => list.filter(o => o.id === 1914 && o.props && !o.props["170"] &&
      (String(o.props["110"] || 0) === "1" || String(o.props["101"] || 0) === "1" || byGroup.get(+o.props["71"])))
      .map(o => String(o.props["110"] || 0) === "1" || String(o.props["101"] || 0) === "1" ? { x: o.x, end: true }
        : { x: o.x, cy: byGroup.get(+o.props["71"]).y, cx: byGroup.get(+o.props["71"]).x, aim: aimOf(byGroup.get(+o.props["71"])), follow: String(o.props["212"] || 0) === "1", yOnly: String(o.props["101"] || 0) === "2", dur: Math.max(0, +o.props["10"] || 0), ease: +o.props["30"] || 0, rate: +o.props["85"] || 2 });
    let staticCams = ENV.GDLM_STATICCAM === "off" ? [] : camOf(objects.filter(o => o.id !== 1914 || !o.props || !camFired(o))).sort((p, q) => p.x - q.x);
    let camT = false; if (CAMTOUCH && ENV.GDLM_STATICCAM !== "off") for (const t of trig.list) if (t.kind === "scam") { t.cam = camOf([objects[t.i]])[0] || null; if (t.cam && !t.cam.end) camT = true; if (t.cam) t.cam.prev = t.cam.cy; }
    while (staticCams.length && staticCams[0].end) staticCams.shift();
    if (staticCams.some(c => c.aim)) staticCams.moving = true;
    staticCams.forEach((c, i) => { const p = i ? staticCams[i - 1] : null; c.prev = p && !p.end ? p.cy : c.cy; });
    if (!staticCams.some(c => !c.end)) staticCams = [];
    if (camT) { staticCams.fired = true; if (trig.list.some(t => t.cam && t.cam.aim)) staticCams.moving = true; }
    // CAMERA OFFSET (1916) on Y: GD's flying / ball band rides with it (the band lab, 2026-12-04; see offsetBand); x-crossing
    // ones only (no spawn 62, no touch 11), each to its key 29 over key 10 s, eased on key 30 / 85
    const camOffs = ENV.GDLM_OFFSETBAND === "off" ? [] : objects.filter(o => o.id === 1916 && o.props && !+(o.props["62"] || 0) && !+(o.props["11"] || 0))
      .map(o => ({ x: o.x, dy: +o.props["29"] || 0, dx: +o.props["28"] || 0, dur: Math.max(0, +o.props["10"] || 0), ease: +o.props["30"] || 0, rate: +o.props["85"] || 2 }))
      .sort((p, q) => p.x - q.x);
    camOffs.forEach((c, i) => { c.prev = i ? camOffs[i - 1].dy : 0; });
    const camOffX = camOffs.map((c, i) => ({ ...c, dy: c.dx, prev: i ? camOffs[i - 1].dx : 0 })); if (camOffX.some(c => c.dy)) camOffs.offX = camOffX;
    const camZooms = ENV.GDLM_OFFSETBAND === "off" || ENV.GDLM_ZOOMBAND === "off" ? [] : objects.filter(o => o.id === 1913 && o.props && !+(o.props["62"] || 0) && !+(o.props["11"] || 0))
      .map(o => ({ x: o.x, dy: +o.props["371"] || 1, dur: Math.max(0, +o.props["10"] || 0), ease: +o.props["30"] || 0, rate: +o.props["85"] || 2 }))
      .sort((p, q) => p.x - q.x);
    camZooms.forEach((c, i) => { c.prev = i ? camZooms[i - 1].dy : 1; c.pre = i ? camZooms[i - 1] : null; });
    // CAMERA MODE (2925): key 111 = free mode. Met inside a flying / ball / spider band it opens the band, without it the band closes again
    const camModes = ENV.GDLM_CAMMODE === "0" ? [] : objects.filter(o => o.id === 2925 && o.props && !+(o.props["62"] || 0) && !+(o.props["11"] || 0))
      .map(o => ({ x: o.x, free: String(o.props["111"] || 0) === "1" })).sort((p, q) => p.x - q.x);
    // a level that starts inside a ramp: the usual start (x 0, y 15) with its middle under a floor slope's line is put on that slope.
    // Rever Au Fond (108855943) begins on four invisible steep slopes that climb to its first floor at y 210; left where he is, the
    // player walks under the floor into a closed end, so GD must lift him. How GD does it is UNMEASURED. GDLM_STARTRAMP=0 = off
    if (spawnY === null && ENV.GDLM_STARTRAMP !== "0" && !(start && (start.mode !== "cube" || start.flip || start.dual))) for (const b of items) {
      if (b.kind !== "slope" || !(b.up > 0) || b.x0 > C.START_X || b.x1 < C.START_X || b.y0 > C.SIZE / 2) continue;
      const line = b.y0 + (C.START_X - b.x0) * b.rise;
      if (line > C.SIZE / 2) spawnY = Math.max(spawnY || 0, line + (start && start.mini ? 9 : C.SIZE / 2) * Math.hypot(1, b.rise));
    }
    return { rseed: +(ENV.GDLM_RSEED || 0), warps: (warpL.length || WARPCALL && objects.some(o => o.id === 1935 && calledWarp(o.props || {}))) && !fx ? warpL : null, objects, header, nObj: objects.length, items, staticCams: staticCams.length || staticCams.fired ? staticCams : null, camOffX: camOffs.offX || null, camOffs: camOffs.some(c => c.dy || c.prev) || camZooms.some(c => c.dy !== 1 || c.prev !== 1) ? camOffs : null, camZooms: camZooms.length ? camZooms : null, cols, secCull, ySec, dyn, trig, posed, groupObj: byGroup, hasDual: !!(start && start.dual) || items.some(b => b.kind === "dual"), endX: maxX + 90, skyY: maxY + 300, startSpeed, start, spawnY, fixGrav, fixRadius, ringsAll: /(?:^|,)kA40,1(?:,|;|$)/.test(header || ""), twoPlayer: /(?:^|,)kA10,1(?:,|;|$)/.test(header || ""),
             camModes: camModes.length ? camModes : null, solids: items.filter(b => b.kind === "solid"), hazards: items.filter(b => b.kind === "hazard"), header };
  }

  // Trap portals: portals of a known level that every route taking them dies after, so passing them untaken is no secret
  // way (noEffect counts them as changing nothing). Found by solveSweep's trap fallback (trapSkips, printed by
  // tools/difficulty_solve.js) and checked against a real-game plan before they go here. Key: id@x,y#objects in the level
  // (the level's object count as its fingerprint; a frame world is matched on the level's own coordinates).
  //  - Dash (official 22): the 1x speed portal at x 2745 beside the cube portal: at 1x the mini cube meets the spikes a
  //    move trigger lowers into its lane at x ~3460; gdsolver's real-game plan goes under it at 3x (2026-11-25).
  //  - Dash: the small 2902 teleport at (15555, 615) inside the rotation maze (blocks 500-548): GD sends the player round the
  //    maze twice (gdsolver's notes on GD's runs: a channel-10 Move fires on the second pass, the ship portal at 15765, 555 is
  //    switched on at the third crossing of x 15765), so the first pass goes by it untouched (2026-11-30, PHYSICS.md "Dash's
  //    rotation maze"). Not a real-game plan check yet: the route must still go round again and take the ship.
  const TRAPS = new Set(["201@2745,149#18329", "2902@15555,615#18329"]);
  const TRAP_COUNTS = new Set([...TRAPS].map(k => +k.split("#")[1]));   // the object counts they name: no key is built for another level
  // a time warp called by its group or touched acts from the tick after, wherever it stands, until the player passes the next one (Haunted Gauntlet #2 110398067 in GD, 2026-12-31,
  // 7162-7171: a toggle orb calls group 15 with a 0.75x warp in it, the next tick goes 0.77 on instead of 1.04 and 2.27 up instead of 3.0). ONE sighting. GDLM_WARPCALL=0 = no called one acts
  // in a dual it is player 1 passing it that slows both, wherever player 2 is (the same level in GD, 2027-01-01, 22946: a warp at player 1's x, player 2 145 behind slows in the same tick). GDLM_WARPDUAL=0 = each by his own x
  const WARPDUAL = ENV.GDLM_WARPDUAL !== "0";
  function warpAt(w, x, s) {
    if (WARPDUAL && typeof DUAL_API.trigX === "number") x = DUAL_API.trigX;
    let m = 1, at = -Infinity;
    for (const v of (w.base || w).warps) { if (v.x > x) break; if (v.groups && s && s.off && v.groups.some(g => s.off[g])) continue; m = v.mod; at = v.x; }
    if (s && s.wcM !== undefined && s.wcX >= at) m = s.wcM;
    return m > 1 ? 1 : m;
  }
  // the clock of what moves goes at the warp from the same tick as the player (the same level, 22946: the lift under player 2 rises 0.375, not 0.75, in the first slow tick). GDLM_WARPLIFT=0 = from the tick after
  const WARPLIFT = ENV.GDLM_WARPLIFT !== "0";
  function warpClock(w, s) {
    if (!(w.base || w).warps) return; const tw = warpAt(w, worldXY(s)[0], s), W = s.wseg || [[0, 0, 1]], e = W[W.length - 1]; if (e[2] === tw) return;
    const at = WARPLIFT && s.tick - 1 > e[0] ? s.tick - 1 : s.tick; s.wseg = W.concat([[at, e[1] + (at - e[0]) * e[2], tw]]);
  }
  // a robot's held rise is a time, so it lasts longer in ticks under a warp (the same level, 23252-23395: 5.31 a tick held on where the sim's 67 ticks were over at half speed). GDLM_WARPHOVER=0 = counted in ticks
  // and its first tick counts at the warp too (25598-25731: 134 ticks at half speed, not 133). GDLM_HOVERWARP1=0 = the first as a whole one
  const HOVERWARP1 = ENV.GDLM_HOVERWARP1 !== "0";
  const WARPHOVER = ENV.GDLM_WARPHOVER !== "0", hoverBy = (w, s) => WARPHOVER && (w.base || w).warps ? warpAt(w, worldXY(s)[0], s) : 1;
  // ---- rotated gameplay (id 2900): frames ----
  // GD 2.2 turns the gameplay, not the world: the player's travel and gravity directions change (Dash, 20 of them;
  // PHYSICS.md "Rotated gameplay"). The sim keeps every rule as "x is the travel, y is up" by stepping a state in the
  // coordinates of its FRAME, against a copy of the level turned into that frame (frameWorld, built once per frame).
  // A frame is the heading hd: 0 +X, 1 -X (reverse), 2 -Y, 3 +Y, with GD's local up U = +Y for the horizontal ones and
  // +X for the vertical ones (gdsolver: frames 1 and 3 both have GD's up at +X; reverse keeps upside-down as it was), so
  // s.grav stays GD's upside-down flag and s.vy GD's y velocity. (u, v) = (P.T, P.U): hd 1 and 3 are mirrors.
  const HEAD = [{ T: [1, 0], U: [0, 1], rot: 0 }, { T: [-1, 0], U: [0, 1], rot: 0, mirror: true },
                { T: [0, -1], U: [1, 0], rot: -90 }, { T: [0, 1], U: [1, 0], rot: 90, mirror: true }];
  const toF = (hd, X, Y) => { const h = HEAD[hd]; return [X * h.T[0] + Y * h.T[1], X * h.U[0] + Y * h.U[1]]; };
  const fromF = (hd, u, v) => { const h = HEAD[hd]; return [u * h.T[0] + v * h.U[0], u * h.T[1] + v * h.U[1]]; };
  // the player's world position (the level's own coordinates)
  function worldXY(s) { return s.hd ? fromF(s.hd, s.x, s.y) : [s.x, s.y]; }
  // an object as the frame sees it: mirrored (flipX toggled, rotation negated), then turned a quarter
  function xformObj(hd, o) {
    if (!hd) return o;
    const h = HEAD[hd], [u, v] = toF(hd, o.x, o.y);
    let rot = o.rot || 0, flipX = !!o.flipX;
    if (h.mirror) { rot = -rot; flipX = !flipX; }
    return Object.assign({}, o, { x: u, y: v, rot: rot + h.rot, flipX });
  }
  // the level turned into frame hd (kept on the base world); hd 0 is the base world itself
  function frameWorld(w, hd) {
    const base = w.base || w;
    if (!hd) return base;
    const F = base.frames || (base.frames = []);
    if (!F[hd]) {
      const fw = makeWorld(base.objects.map(o => xformObj(hd, o)), base.header, hd);
      for (const b of fw.items) if (TRAPS.has(base.objects[b.i].id + "@" + base.objects[b.i].x + "," + base.objects[b.i].y + "#" + base.objects.length)) b.trap = true;
      fw.base = base; fw.hd = hd; fw.endX = Infinity; fw.skyY = Infinity; fw.startSpeed = base.startSpeed;
      F[hd] = fw;
    }
    return F[hd];
  }
  const fwOf = (w, s) => (s && s.hd) || w.base ? frameWorld(w, (s && s.hd) || 0) : w;
  // GD 2.2's trigger queue (GJBaseGameLayer::checkSpawnObjects, read from the disassembly by gdsolver, frames.hpp): the
  // triggers the player passes sit in per-channel buckets (key 170, default 0), each sorted once (key 115 "ord", then the
  // channel's axis); every tick GD walks ONLY the active channel from its cursor and stops at the first element the
  // player has not passed -- along world x, or world y while the frame is turned; backwards when the channel's reverse
  // bit is set. A 2900 with 171 switches the active channel to 173 (reverse bit = its travel is -X or -Y), and turns the
  // gameplay unless 172 ("channel only"); at most one turn a tick. So triggers in a turned section fire by their own
  // channel, and the level's ordinary ones (channel 0) wait while another channel is active. Only built for a level
  // that has a 2900 or a channel; every other level keeps the plain x walk (T.byX), unchanged.
  const MV = { 1: [0, 1], 2: [0, -1], 3: [-1, 0], 4: [1, 0] };          // 166 / 167 directions: up, down, left, right
  const GND_HD = { 4: 0, 3: 1, 2: 2, 1: 3 };
  function rotQDir(rot, flipX) {   // GD's getObjectDirection: 1 y asc, 2 y desc, 3 x desc, 4 x asc
    const r = Math.trunc(rot) % 360;
    if (r === 0) return flipX ? 3 : 4;
    if (r === 180 || r === -180) return flipX ? 4 : 3;
    if (r === 90 || r === -270) return flipX ? 1 : 2;
    if (r === 270 || r === -90) return flipX ? 2 : 1;
    return 4;
  }
  function buildQueue(objects, T) {
    const rots = [];
    objects.forEach((o, i) => {
      if (o.id !== 2900) return;
      const p = o.props || {}, gnd = +p["167"] || 0, rot = o.rot || 0;
      const hd = GND_HD[gnd] !== undefined ? GND_HD[gnd] : [0, 2, 1, 3][((Math.round(rot / 90) % 4) + 4) % 4];
      rots.push({ i, x: o.x, y: o.y, rot, flipX: !!o.flipX, hd, gnd: gnd || [4, 3, 2, 1][hd],
                  mv: +p["166"] || 0, modY: p["169"] === "1" ? (p["583"] !== undefined ? +p["583"] : 0) : 1, ovr: p["584"] === "1",
                  chan: +p["170"] || 0, ord: +p["115"] || 0, swarm: p["171"] === "1", swch: +p["173"] || 0, chanOnly: p["172"] === "1",
                  touch: p["11"] === "1" });
    });
    const chanOf = t => +((objects[t.i].props || {})["170"]) || 0;
    if (!rots.length && !T.byX.some(t => chanOf(t))) return null;
    const dir = new Map();
    for (const r of rots) if (r.swarm && !dir.has(r.swch)) dir.set(r.swch, rotQDir(r.rot, r.flipX));
    const chans = new Map();
    const add = (ch, e) => { if (!chans.has(ch)) chans.set(ch, []); chans.get(ch).push(e); };
    for (const t of T.byX) add(chanOf(t), { k: t.k, i: t.i, px: t.x, py: t.y, ord: +((objects[t.i].props || {})["115"]) || 0 });
    for (const r of rots) if (!r.touch) add(r.chan, { r, i: r.i, px: r.x, py: r.y, ord: r.ord });
    for (const [ch, L] of chans) {
      const d = dir.get(ch) || 4, ax = e => d === 1 ? e.py : d === 2 ? -e.py : d === 3 ? -e.px : e.px;
      L.sort((a, b) => a.ord !== b.ord ? a.ord - b.ord : Math.trunc(a.ord + ax(a)) - Math.trunc(b.ord + ax(b)) || a.i - b.i);
    }
    return { chans, rots, dir };
  }
  // the turn itself (PlayerObject::rotateGameplay, gdsolver's measurements on Dash): the world point carries over; 166
  // sets gravity (upside down when it points along the new frame's up); a turn onto the other axis sets the y speed to
  // the travel speed x the trigger's velocity mod (169 edit velocity: 583, else x1; 584 override: 583 itself), a turn
  // that only reverses keeps it (halved if gravity flips, as flipGravity does). Ground contact and the flying band end.
  const TURN_EDGE = !(typeof process !== "undefined" && process.env && process.env.GDLM_TURNEDGE === "0");
  function rotateGameplay(s, r) {
    const h0 = s.hd || 0, h1 = r.hd;
    const [X, Y] = fromF(h0, s.x, s.y);
    let g = s.grav;
    if (MV[r.mv]) { const G = MV[r.mv], U = HEAD[h1].U; g = G[0] * U[0] + G[1] * U[1] > 0 ? -1 : 1; }
    const sameAxis = (h0 >= 2) === (h1 >= 2);
    if (sameAxis) { if (g !== s.grav) s.vy *= 0.5; }
    else s.vy = q3(r.ovr ? r.modY : r.modY * SPEEDS[s.sp].x);
    s.grav = g;
    if (s.prev) { const [pX, pY] = fromF(h0, s.prev[0], s.prev[1]), [pu, pv] = toF(h1, pX, pY); s.prev = [pu, pv, s.prev[2]]; }
    const [u, v] = toF(h1, X, Y);
    s.x = u; s.y = v; s.hd = h1;
    s.grounded = false; s.onSlope = false; s.og = false; s.act = "turn";
    if (TURN_EDGE) s.slopeEdge = false;   // a turn ends the slope contact too: no slope launch the tick after (GDLM loop lab v2; GD unchecked; GDLM_TURNEDGE=0 = off)
    if (!sameAxis) { s.floorY = h1 >= 2 ? -Infinity : 0; s.ceilY = Infinity; }
  }
  // walk the active channel (see buildQueue); fire(t) fires a gameplay trigger; returns true when the frame turned
  // with two players its triggers go by player 1's x too, as the plain walk's do: player 2, 1.8 ahead, set off a teleport and a stop a tick or two early (Spider #3 133405788 in GD, 2027-01-01, 6519 and
  // 6537). GDLM_QUEUEP1=0 = by whoever steps
  const QUEUEP1 = !(typeof process !== "undefined" && process.env && process.env.GDLM_QUEUEP1 === "0");
  function walkQueue(Q, T, s, fire, offT) {
    let [wx, wy] = worldXY(s); if (QUEUEP1 && !s.hd && typeof DUAL_API.trigX === "number") wx = DUAL_API.trigX;
    for (;;) {
      const ch = s.ch || 0, L = Q.chans.get(ch);
      if (!L) return false;
      const i = (s.cq && s.cq[ch]) || 0;
      if (i >= L.length) return false;
      const e = L[i], rev = ((s.crev || 0) >> ch) & 1, vert = (s.hd || 0) >= 2;
      const ref = vert ? wy : wx, p = vert ? e.py : e.px;
      if (!rev ? ref < p : p < ref) return false;
      s.cq = Object.assign({}, s.cq); s.cq[ch] = i + 1;
      if (e.r) {
        const r = e.r;
        if (r.swarm) { s.ch = r.swch; s.crev = (r.gnd === 2 || r.gnd === 3) ? ((s.crev || 0) | (1 << r.swch)) : ((s.crev || 0) & ~(1 << r.swch)); }
        if (!r.chanOnly) { rotateGameplay(s, r); return true; }
      } else { const t = T.list[e.k]; if (!offT(t)) fire(t, s.tick); }
    }
  }

  // ---- triggers that change the level as you play: move, toggle, spawn ----
  // Read from the object keys (GD 2.2): 51 target group, 57 an object's groups ("3.7"), 28/29 move
  // x/y in units (30 = a block), 10 duration (s), 30 easing, 85 easing rate, 56 toggle on (1) / off,
  // 63 spawn delay (s), 11 touch triggered, 62 spawn triggered.
  // A trigger fires when the player's x passes its x, a touch-triggered one when the player's box
  // meets its 30x30, a spawn-triggered one only when a spawn trigger calls its group.
  // NOT modelled: move "lock to player" (58/59), "move to target" (100), follow, rotate, the
  // player being carried by a block moving sideways (carried DOWN is modelled: GDLM_CARRY). sure:false -- checked on the plans only.
  function groupsOf(o) {
    const g = o.props && o.props["57"];
    return g ? String(g).split(".").map(Number).filter(n => n > 0) : [];
  }
  // Which triggers can change the gameplay (2026-11-29, PERF.md "Deco triggers"): a move / rotate / scale / follow /
  // toggle on a group that holds a gameplay object (or a live trigger, for toggles), a spawn / random that reaches a live
  // trigger, a stop on a live trigger's group; a live one's target, centre and followed group count as gameplay too.
  // The rest only move deco: the sweep (GAMEONLY) does not fire them -- every state copied s.fired for each of them,
  // 18% of a decorated level's search. Routes are the same; GDLM_GAMEONLY=0 fires everything.
  const STATICTGT = ENV.GDLM_STATICTGT !== "0";   // a static camera's target counts where it has been moved to (staticAim)
  const COUNTLIVE = ENV.GDLM_COUNTLIVE !== "0";
  const MOVERS = new Set(["move", "rotate", "scale", "follow", "pfollow", "afollow", "kfanim"]);
  function markLive(T, items, objects) {
    const R = new Set();
    for (const b of items) for (const g of b.groups) R.add(g);
    for (const g of T.cgroups || []) R.add(g);
    for (const o of objects) if (o.id === 1935) for (const g of groupsOf(o)) R.add(g);   // a time warp a toggle switches off (warpAt)
    // the object a static camera aims at sets the flying band (staticBand), so what moves that object is gameplay too
    if (STATICTGT) { const aims = new Set(objects.filter(o => o.id === 1914 && o.props && +o.props["71"]).map(o => +o.props["71"]));
      if (aims.size) for (const o of objects) { const gs = groupsOf(o); if (gs.some(g => aims.has(g))) for (const g of gs) R.add(g); } }
    if (TOUCHMOVE) for (const t of T.list) if (t.touch) for (const g of t.groups) R.add(g);   // what moves a touch trigger
    // what moves the object a teleport trigger aims at moves the player (GDLM_TPAF)
    if (ENV.GDLM_TPAF !== "0") { const tp = new Set(T.list.filter(t => t.kind === "tp").map(t => t.group)); if (tp.size) for (const o of objects) { const gs = groupsOf(o); if (gs.some(g => tp.has(g))) for (const g of gs) R.add(g); } }
    const L = T.list, live = new Set();
    // a move on a group a rotate also turns starts with the rotate's lag (GLUNGUS run 8, 2026-12-17: the 918 of group 35,
    // moved by two 901s and turned by a 1346, ran 2 ticks behind the sim through both moves; plain moves are on time).
    // GDLM_MOVEROTLAG=1 = on (under test)
    if (MOVEROTLAG) { const rg = new Set(L.filter(u => u.kind === "rotate").map(u => u.group));
      for (const u of L) if (u.kind === "move" && rg.has(u.group)) u.lag = ROT_LAG; }
    const inLive = g => L.some(u => live.has(u.k) && u.groups.includes(g));
    for (let changed = true; changed;) {
      changed = false;
      for (const t of L) {
        if (live.has(t.k)) continue;
        let on = false;
        if (t.kind === "spawn" || t.kind === "event" || t.kind === "coll") on = (T.byGroup.get(t.group) || []).some(u => live.has(u.k));
        else if (t.kind === "ring") on = (T.byGroup.get(t.group) || []).some(u => live.has(u.k)) || R.has(t.group) || inLive(t.group);
        else if (t.kind === "random") on = [t.group, t.groupB].some(g => (T.byGroup.get(g) || []).some(u => live.has(u.k)));
        else if (t.kind === "arandom") on = t.picks.some(([g]) => (T.byGroup.get(g) || []).some(u => live.has(u.k)));
        else if (t.kind === "stop") on = inLive(t.group);
        else if (t.kind === "scam" || t.kind === "pickup" || t.kind === "icmp" || t.kind === "iedit" || t.kind === "tp" || t.kind === "end" || t.kind === "area" || t.kind === "aedit" || t.kind === "options" || t.kind === "gravmod" || t.kind === "warp" || COUNTLIVE && t.kind === "reverse") on = true;   // a teleport moves the player: always live; items can switch gameplay on and off (instant count): always live
        // a count (1611) or a sequence calls what is in its groups, as an instant count does: Force #3's door of saws (110772842, x 23010) opened at 8 pickups in the whole world only,
        // so no search got through. GDLM_COUNTLIVE=0 = left out
        else if (COUNTLIVE && t.kind === "seq") on = (t.seq || []).some(q => { const g = Array.isArray(q) ? q[0] : q; return R.has(g) || inLive(g); }) || R.has(t.group) || inLive(t.group);
        else on = R.has(t.group) || ((t.kind === "toggle" || t.kind === "icount" || t.kind === "touchreg" || COUNTLIVE && t.kind === "count") && inLive(t.group));
        if (!on) continue;
        live.add(t.k); t.live = true; changed = true;
        for (const g of [t.fgroup, t.target, t.tcenter, t.center, t.sg1, t.sg2]) if (g) R.add(g);
        // what moves the object an advanced follow goes after is gameplay too (Spider #3: group 10 on 53, whose object is in 54, on player 2)
        if (ENV.GDLM_AFP2 !== "0" && t.kind === "afollow" && t.afL) for (const o of objects) { const gs = groupsOf(o); if (gs.includes(t.afL)) for (const g of gs) R.add(g); }
      }
    }
    T.nLive = live.size;
  }
  // playWorld(w): the same level for questions about PLAY only (timing windows, does this route live): triggers that only
  // move deco never fire there. On the full Hellgate each firing copied the record of every trigger fired so far, 54% of the
  // time of its timing windows (PERF.md "Play worlds"). The player's path is the same tick for tick; the states carry no
  // deco record, so never draw from them (lib/vfx.js, posedObjects of a deco object). GDLM_GAMEONLY=0 = the world itself.
  const PLAYW = new WeakMap();
  function playWorld(w) {
    if (!w || w.base || w.playOnly || !w.trig || ENV.GDLM_GAMEONLY === "0" || w.trig.nLive === w.trig.list.length) return w;
    const p = PLAYW.get(w);
    // the caller may have changed w since (a start state, coins): all but the play world's own three fields are taken again.
    // A spread, then field by field: Object.assign into it made it a dictionary-mode object, and every read of the world in
    // step() went through V8's slow generic lookup (PERF.md "One class of state")
    if (p) { for (const k in w) if (p[k] !== w[k] && k !== "trig" && k !== "frames" && k !== "playOnly") p[k] = w[k]; return p; }
    const T = w.trig, some = a => { const l = a && a.filter(t => t.live); return l && l.length ? l : null; };
    const q = { ...w, trig: { ...T, lock: some(T.lock), follow: some(T.follow), pf: some(T.pf), afS: some(T.afS), hasToggle: undefined, hasTouch: undefined }, frames: undefined, playOnly: true };
    PLAYW.set(w, q);
    return q;
  }
  // SPAWN REMAP (GD 2.2, 1268 key 442 = "old.new.old.new..."): what the spawned triggers act on is swapped, the group ids they name
  // read through the pairs, and spawns they set off pass it on (their own pairs first); 441 = 1 on a spawn: remaps from
  // above stop there. Dash (22) in GD, 2026-12-24, tick 6206: a touched block's spawn calls the moves written for group 100
  // with "100.494.101.495", and block 494 sinks. Each remapped firing is its own trigger here (copies in groups below 0), so all
  // that is keyed by a trigger (fired, delays, stops) keeps them apart. Item ids are not swapped (unread). GDLM_REMAP=0 = off
  const REMAP = ENV.GDLM_REMAP !== "0", REMAP_MAX = 60000;
  const CALLS = new Set(["spawn", "event", "coll", "random", "arandom", "icmp"]);   // their groups are CALLED: the callee needs the map too
  function remapSpawns(objects, list, byGroup) {
    const own = t => { const v = objects[t.i].props["442"]; if (t.kind !== "spawn" || !v) return null;
      const a = String(v).split(".").map(Number), m = new Map(); for (let k = 0; k + 1 < a.length; k += 2) if (a[k] !== a[k + 1]) m.set(a[k], a[k + 1]);
      return m.size ? m : null; };
    const base = list.filter(own);
    if (!base.length) return;
    const made = new Map(), called = new Map(byGroup), plain = new Map(base.map(t => [t, Object.assign({}, t)]));   // the level's own callees, as written
    let next = -1;
    const to = (g, m) => m && m.has(g) ? m.get(g) : g;
    const call = (g, m) => {   // the group that stands for "g called under the map m"
      if (!m || !m.size || !called.has(g)) return g;
      const key = g + "|" + [...m].sort((a, b) => a[0] - b[0]).join(";");
      if (made.has(key)) return made.get(key);
      if (list.length > REMAP_MAX) return g;
      const v = next--; made.set(key, v);
      const copies = called.get(g).map(u => { const c = Object.assign({}, plain.get(u) || u); list.push(c); return c; });
      byGroup.set(v, copies);
      for (const c of copies) point(c, m);
      return v;
    };
    const point = (t, m) => {   // t's group fields read through the map m it is called under
      const mine = own(t);
      if (CALLS.has(t.kind)) {
        let down = t.kind === "spawn" && objects[t.i].props["441"] === "1" ? null : m;
        if (mine) { const c = new Map(down || []); for (const [a, b] of mine) c.set(a, to(b, down)); down = c; }
        const via = g => g ? call(to(g, m), down) : g;
        t.group = via(t.group);
        if (t.groupB) t.groupB = via(t.groupB);
        if (t.kind === "icmp") { t.sg1 = via(t.sg1); t.sg2 = via(t.sg2); }
        if (t.picks) t.picks = t.picks.map(([g, c]) => [via(g), c]);
        return;
      }
      if (t.kind === "iedit") return;
      for (const k of ["group", "target", "tcenter", "center", "fgroup", "afL"]) if (t[k]) t[k] = to(t[k], m);
    };
    for (const t of base) point(t, null);
    list.forEach((t, k) => { t.k = k; });
  }
  let GAMEONLY = false;
  const MOVEROTLAG = ENV.GDLM_MOVEROTLAG === "1";
  // saw radii measured in GD where OpenGD's table is off. 1705: 32.7, not 32.3 (GLUNGUS run 8, 2026-12-17: GD killed a ship
  // 62.26 from a 1.447 x 1705 at the saw's frame-held place, the sim's 15 + 46.74 let it through; probeagree --all 719
  // attempts: 0 lost, 1 more exact). SCALED ones only: GDLM 120 v10 in GD passes a 1705 of normal size at 47.52, so there it is 32.52 at most. GDLM_SAWR="id:r,..." adds / overrides, GDLM_SAWR=off = OpenGD's radii
  const SAW_R = ENV.GDLM_SAWR === "off" ? {} : { 1705: 32.7 };
  if (ENV.GDLM_SAWR && ENV.GDLM_SAWR !== "off") for (const kv of String(ENV.GDLM_SAWR).split(",").filter(Boolean)) { const [k, v] = kv.split(":"); SAW_R[+k] = +v; }
  const sawR = (o, d) => SAW_R[o.id] !== undefined && (ENV.GDLM_SAWR || Math.max(...O.scaleOf(o)) !== 1) ? SAW_R[o.id] : d.r || 0;
  const ROT_LAG = ENV.GDLM_ROTLAG !== undefined ? +ENV.GDLM_ROTLAG : 2;   // ticks (12-15 order lab): where a rotated object is DRAWN, counted from the tick the rotate fires
  // ... but the player meets it where its turn is by then, with no lag against the moves: GD's log of a tick holds the moves of our tick - 2 and the turns of our tick, and a step collides
  // with both of tick - 2 (Acid #2 127028328 in GD, 961, an orb that follows a circling object, watched tick by tick; Force #2 68048356, 3262, blue pads turned 178 degrees;
  // Power #2 63521554, 5204; Time #2 32614529, 15807; a lag of 1 does as well in all of them). GDLM_ROTNOW=0 = the drawn place
  const SCALELAG = ENV.GDLM_SCALELAG !== undefined ? +ENV.GDLM_SCALELAG : 1;
  const ROTNOW = ENV.GDLM_ROTNOW !== "0", ROT_HIT = ENV.GDLM_ROTLAG !== undefined ? ROT_LAG : ROTNOW ? 0 : ROT_LAG;
  // Things to collect: 2.1's key, heart, potion, skull and small coin (1275, 1587, 1589, 1598, 1614) and 2.2's pixel items
  // (4401-4539). Each does one of two jobs the moment the player touches it, once: "pickup item" (381 = 1, 2.1's 79 = 1) adds
  // one to item 80 (78 = 1 takes one away), "toggle trigger" (382 = 1, 79 = 2) switches group 51 on (56 = 1) or off. The keys
  // are read off nine community levels: in Spectral Mansion (151331147) the five of seven items with 381 are what the item
  // compares after them count (1, 2, 3, 4, 5), and each pushes the wall behind the player back. UNMEASURED in GD, and so is
  // their reach (30 x 30 times the scale here). GDLM_COLLECT=0 = scenery, as before
  const COLLECT = ENV.GDLM_COLLECT !== "0", COLLECTS = new Set([1275, 1587, 1589, 1598, 1614]);
  const collectKind = (id, p) => !COLLECT || !(COLLECTS.has(id) || id >= 4401 && id <= 4539) ? null
    : (p["381"] === "1" || p["79"] === "1") && +p["80"] ? "pickup" : (p["382"] === "1" || p["79"] === "2") && +p["51"] ? "toggle" : null;
  function readTriggers(objects, fx) {
    const list = [];
    objects.forEach((o, i) => {
      const p = o.props || {}, id = o.id;
      const col = collectKind(id, p);
      const kind = col ? col : id === 901 ? "move" : id === 1049 ? "toggle" : id === 1268 ? "spawn" : id === 1346 ? "rotate" : id === 1616 ? "stop"
        : id === 1347 ? "follow" : id === 2067 ? "scale" : id === 1912 ? "random"
        : id === 1817 ? "pickup" : id === 1811 ? "icount" : id === 1914 && ENV.GDLM_CAMTOUCH !== "0" && (p["11"] === "1" || p["62"] === "1") ? "scam" : id === 1814 && ENV.GDLM_PFOLLOW !== "0" ? "pfollow" : id === 3016 && ENV.GDLM_AFOLLOW !== "0" ? "afollow" : id === 3033 && ENV.GDLM_KFANIM !== "0" ? "kfanim" : id === 3620 && ENV.GDLM_ICMP !== "0" ? "icmp" : id === 3619 && ENV.GDLM_ICMP !== "0" ? "iedit" : id === 3604 ? "event" : id === 1815 ? "coll" : id === 1594 ? "ring" : id === 1935 && WARPCALL && calledWarp(p) ? "warp" : id === 3022 ? "tp" : id === 3600 ? "end" : id === 2899 && (+p["165"] || +p["160"] || (+p["199"] && CTL2)) ? "options" : id === 2066 && ENV.GDLM_GRAVTRIG !== "0" ? "gravmod" : id === 1595 && ENV.GDLM_TOUCHTRIG !== "0" ? "touchreg" : id === 2068 && ENV.GDLM_ARANDOM !== "0" ? "arandom" : id === 1917 && ROOMS ? "reverse" : id === 1611 && COUNTTRIG ? "count" : id === 3607 && ROOMS ? "seq" : (id === 3006 || (id === 3007 && ENV.GDLM_AROTATE !== "0") || (id === 3008 && ENV.GDLM_ASCALE !== "0")) && ENV.GDLM_AREA !== "0" ? "area" : id >= 3011 && id <= 3013 && ENV.GDLM_AREAEDIT !== "0" ? "aedit" : null;
      if (!kind) return;
      const t = { i, kind, x: o.x, y: o.y, group: +p["51"] || 0, touch: p["11"] === "1" || !!col, spawned: p["62"] === "1" && !col,
                  groups: groupsOf(o) };
      // items (LIVES.md): pickup 1817 adds 77 to item 80 (139 override = set to it: ASSUMED key); instant count 1811 toggles
      // group 51 (56 on / off) when item 80 compares to 77 by 88 (0 equal, 1 larger, 2 smaller). Keys from 2.1's format and
      // the census of 50 rated 2.2 levels (tools/itemkeys.js), UNCHECKED in GD until the lives lab runs (LABS.md)
      if (kind === "pickup" || kind === "icount") { t.item = +p["80"] || 0; t.count = +p["77"] || 0; }
      if (kind === "pickup") t.override = p["139"] === "1";
      if (col === "pickup") { t.count = p["78"] === "1" ? -1 : 1; t.override = false; }
      if (kind === "icount") { t.cmp = +p["88"] || 0; t.on = p["56"] === "1"; }
      // item compare 3620 (GD 2.2; GJBaseGameLayer::activateItemCompareTrigger in the 2.2081 decompile): item 1 (476 its kind,
      // 80 its id) op 480 (1 + 2 - 3 x 4 /, 0 = x) mod 479, against item 2 (477, 95) op 481 mod 483 or mod 483 alone, compared
      // by 482 (0 ==, 1 >, 2 >=, 3 <, 4 <=, 5 !=) within tolerance 484; rounding 485 / 486 (1 round 2 floor 3 ceil), sign
      // 578 / 579 not modelled. True spawns group 51, false group 71. Item kinds 1 item, 2 timer, 3 points, 4 main time,
      // 5 attempts (the kind names from the 2.2 editor, UNCHECKED): timer and points read 0, attempts GDLM_ATTEMPT (default 2:
      // a solve is a run after a first try -- Blissful Anguish kills attempt 1 on purpose, 3620 "attempts > 1" switches its
      // spikes off). GDLM_ICMP=0 = not modelled (2026-12-13)
      if (kind === "icmp") { const n = (k, d) => p[k] !== undefined && p[k] !== "" ? +p[k] : d;
        Object.assign(t, { item: n("80", 0), item2: n("95", 0), m1: n("476", 0), m2: n("477", 0), mod1: n("479", 1), mod2: n("483", 0),
          r1: n("480", 0), r2: n("481", 0), r3: n("482", 0), tol: n("484", 0), rd1: n("485", 0), rd2: n("486", 0), sg1: n("51", 0), sg2: n("71", 0) }); }
      // item edit 3619 (activateItemEditTrigger): value = item 1 (476, 80) op 481 item 2 (477, 95), op 482 mod 479 -- or mod 479
      // alone with no item --, rounded 485, then put into the target (478 its kind, 51 its id) by 480 (0 =, 1 +=, 2 -=,
      // 3 *=, 4 /=), rounded 486. Only target kind 1 (an item) is kept; timers / points are not modelled. The decompile
      // applies the mod only when item 2 is used; read as "when an item is used" (UNCHECKED in GD). GDLM_ICMP=0 = off
      // follow player y 1814 (GJBaseGameLayer::processPlayerFollowActions, every 240 Hz step): each object of group 51 moves
      // toward the player's y `delay` s ago (91; GD keeps it every 0.01 s) + offset 92, by speed 90 x 60 dt (clamped 0..1),
      // at most max speed 105 x 60 dt a step (0 = no cap), for duration 10 s (-1 = for good). Modelled for the group as one
      // body (GD moves each object on its own, so a tall group closes up: not modelled). GDLM_PFOLLOW=0 = off. Measured in GD on
      // 2026-12-23 (GDLM Echo room lab, 12 groups, delays 0.8-2.525 s, 0.9 units rms): the delay counts in whole 0.01 s and GD
      // remembers no further back than 1.99 s, a longer delay is played as 1.99 s; GDLM_PFCAP=0 = the old uncapped delay
      if (kind === "pfollow") { const n = (k, d) => p[k] !== undefined && p[k] !== "" ? +p[k] : d;
        t.pspd = n("90", 1); t.pdly = Math.max(0, n("91", 0)); if (ENV.GDLM_PFCAP !== "0") t.pdly = Math.min(1.99, Math.floor(t.pdly * 100 + 1e-6) / 100); t.poff = n("92", 0); t.pmax = n("105", 0);
        const d = n("10", 0.5); t.dur = d < 0 ? Infinity : d * C.TPS; }
      // advanced follow 3016 (GJBaseGameLayer::processAdvancedFollowAction), its common form only: mode 367 = 0 with easing
      // 361 <= 1 moves each object of group 51 by the whole way to its target every step, so it sits ON the target: player 1
      // (138 = 1) or group 71's object; 306 / 307 = x / y only. The GDLM follow keyframe lab (2026-12-12) saw exactly that.
      // GDLM_AFOLLOW=0 = off (2026-12-13).
      // Its other forms (run 11, 2026-12-13, from the same function; GDLM_AFFULL=0 = left out as before): delay 292, max speed
      // 298, max range 308, easing 361 > 1, mode 367 = 1 (accelerate 334 with friction 558, near distance 359 / near
      // acceleration 357 / near friction 561) and 2 (steer 316, low / high steer 318 / 320 under / over speed 322 / 324, break
      // 326 / 328 / 330 / 332, start speed 300 at direction 563) step a velocity each tick toward the target as it was `delay`
      // s ago (stepAfollow). GD draws per-object variances from m_varianceValues and fast_rand: the sim takes the mean (0 for
      // the first, half the variance for fast_rand). The group moves as one body by its first object (GD moves each object
      // by its own distance; the same where a group's objects sit together). UNCHECKED in GD: only the snap form was in a lab.
      if (kind === "afollow") { const n = (k, d) => p[k] !== undefined && p[k] !== "" ? +p[k] : d;
        t.afP = p["138"] === "1"; t.afL = n("71", 0); t.afX = p["306"] === "1"; t.afY = p["307"] === "1";
        // key 200 follows player 2 (18 of 125 levels with this trigger; 138 is player 1). UNMEASURED: Spider #3 133405788 hangs the place player 1 is held at on it. GDLM_AFP2=0 = left out
        t.afP2 = ENV.GDLM_AFP2 !== "0" && p["200"] === "1"; if (!t.afP && !t.afL && !t.afP2) return;
        const mode = n("367", 0), ease = n("361", 0), dly = n("292", 0), maxs = n("298", 0), rng = n("308", 0), h = k => n(k, 0) * 0.5;
        if (mode || ease > 1 || dly || maxs || rng) {
          if (ENV.GDLM_AFFULL === "0") return;
          t.afS = { mode, ease, dly: Math.max(0, dly), maxs, rng, acc: n("334", 0), fr: n("558", 0), nearD: n("359", 0), nearA: n("357", 0),
            nearF: n("561", 0), steer: n("316", 0) + h("317"), sLow: n("318", 0) + h("319"), sHigh: n("320", 0) + h("321"),
            rLow: n("322", 0) + h("323"), rHigh: n("324", 0) + h("325"), brk: n("326", 0) + h("327"), brkA: (n("328", 0) + h("329")) * 0.017453,
            brkS: n("330", 0) + h("331"), brkLim: n("332", 0) + h("333"), sSpd: n("300", 0) + h("301"), sDir: n("563", 0) + h("564"),
            sMode: n("572", 0), tDir: p["305"] === "1" };
        } }
      // keyframe animation 3033 (GJBaseGameLayer::playKeyframeAnimation -> GJEffectManager's keyframe command, run 11,
      // 2026-12-13): group 51 walks the path of the keyframe objects 3032 in group 76 (their keyframe group 373, in their
      // 374 order), relative to the first key, x by 521 and y by 545 (absent = 0: GD saves them only when not 0), each
      // segment the key's 10 seconds (x the time mod 520, a GUESS: unread, 1 in the lab) eased by its 30 / 85; a key with
      // curve 378 makes the path a natural cubic spline over time (tk::spline) as the follow keyframe lab saw (x even, y a
      // smooth curve). Rotation / scale keys, close loop 376, spawn 51 on a key and centre 71 are left out. The keyframe
      // lab checked the path (GDLM follow keyframe lab, 2026-12-12); 16 ladder levels move hitboxes with it.
      // GDLM_KFANIM=0 = off.
      if (kind === "kfanim") { const n = (k, d) => p[k] !== undefined && p[k] !== "" ? +p[k] : d;
        t.xm = n("521", 0); t.ym = n("545", 0); const tm = n("520", 1) || 1, ag = n("76", 0);
        if (!t.group || !ag || (!t.xm && !t.ym)) return;
        const ks = objects.filter(q => q.id === 3032 && groupsOf(q).includes(ag));
        if (ks.length < 2) return;
        const kg = +(ks[0].props && ks[0].props["373"]) || 0;
        const K = ks.filter(q => (+(q.props && q.props["373"]) || 0) === kg).sort((a, b) => (+(a.props["374"] || 0)) - (+(b.props["374"] || 0)));
        if (K.length < 2) return;
        const kp = (q, k, d) => q.props && q.props[k] !== undefined && q.props[k] !== "" ? +q.props[k] : d;
        t.keys = K.map(q => ({ x: q.x, y: q.y, d: Math.max(0, kp(q, "10", 0)) * tm, e: kp(q, "30", 0), r: kp(q, "85", 2), c: kp(q, "378", 0) === 1 }));
        let T0 = 0; for (const q of t.keys) { q.t = T0; T0 += q.d; }
        if (t.keys.some(q => q.c)) { const ts = t.keys.map(q => q.t); t.splX = natSpline(ts, t.keys.map(q => q.x)); t.splY = natSpline(ts, t.keys.map(q => q.y)); }
        t.ext = Math.max(...t.keys.map(q => Math.abs(q.x - t.keys[0].x))) * Math.abs(t.xm);
      }
      if (kind === "iedit") { const n = (k, d) => p[k] !== undefined && p[k] !== "" ? +p[k] : d;
        Object.assign(t, { item: n("80", 0), item2: n("95", 0), m1: n("476", 0), m2: n("477", 0), tm: n("478", 0), tid: n("51", 0),
          mod1: n("479", 1), r1: n("480", 0), r2: n("481", 0), r3: n("482", 0), rd1: n("485", 0), rd2: n("486", 0) }); }
      // listeners (which events: eventsOf; STORYFIGHT.md "GD's interaction triggers"; keys from 48 rated 2.2 levels, tools/itemkeys.js --ids 3604,1815,
      // and the event list from GD's GJGameEvent enum, Geode bindings): once fired (x, touch or spawned) a listener stays on
      // and SPAWNS group 51 each time its event happens. Event trigger 3604: 430 = the events ("69.70"; 69 JumpPush = the
      // button goes down in any mode, 70 JumpRelease; the others in eventsOf). Collision trigger 1815: block A
      // id 80 (or the player, 138 = 1) meets collision block (1816) id 95; 93 = on exit instead. UNCHECKED in GD.
      if (kind === "event") t.events = new Set(String(p["430"] || "").split(".").map(Number).filter(n => n > 0));
      if (kind === "coll") { t.ca = +p["80"] || 0; t.cb = +p["95"] || 0; t.cp1 = p["138"] === "1"; t.cexit = p["93"] === "1"; }
      // the end trigger (3600, GD 2.2): fired (x, touch or spawned) it ends the level there, a clear (35 of the 57 rated
      // ladder levels carry one, often with deco or a cut-scene past it, so the last object's x is not the level's end).
      // 51 = where the end walls go (not needed for the clear). UNCHECKED in GD. GDLM_END3600=0 = not modelled
      if (kind === "end" && ENV.GDLM_END3600 === "0") return;
      // the options trigger (2899) key 165: 1 = player 1's button does nothing, -1 = back on. MEASURED in GD (GDLM options lab,
      // probe run 2026-12-12): a press while off does not jump, a press after -1 does, and a button held across the -1 jumps
      // the tick the controls come back (199 did nothing to player 1). Other 2899 keys are not modelled. GDLM_OPT165=0 = off
      // a 2899 with key 170 is in that trigger channel: it fires only while the channel is active (the trigger queue below).
      // GDLM options lab 2 (2026-12-12, 5 of 5 stations as the game): 199 changes nothing for player 1; a 165 in channel 9 / 12
      // never fired on a level with no channel switch (a press after it jumped; an "on" in channel 12 never turned it back on)
      if (kind === "options") { if (ENV.GDLM_OPT165 === "0") return; t.ctl = +p["165"] || 0; t.ctl2 = +p["199"] || 0; t.unl = +p["160"] || 0; }
      // the gravity trigger (2066): the player's gravity times key 148 from then on (GJBaseGameLayer::triggerGravityChange sets
      // m_gravityMod; PlayerObject::updateJump: gravity = (ball / flying / spider ? 0.9582 : m_gravity) * m_gravityMod, so every
      // mode but the wave). 138 / 200 = player 1 / 2 only, 201 = the player who fired it (census: 1266 triggers in 131 levels,
      // 148 on all of them, 0.25-14.3). Player 1 only in the sim. UNCHECKED in GD. GDLM_GRAVTRIG=0 = not modelled (Run 12)
      // the touch trigger (1595): once fired, every press of the button (and, in hold mode 81, every release) toggles group
      // 51 -- 82: absent = flip it, 1 = on, 2 = off; hold mode: the press does that, the release the opposite (on <-> off,
      // a flip flips back). 198: 1 / 2 = player 1 / 2's button only; 89 dual mode = player 1's side only. From the 2.2081
      // decompile (GJEffectManager::playerButton; its non-hold "toggle" branch reads garbled, a flip assumed). Census: 464
      // triggers in 136 downloaded levels. UNCHECKED in GD. GDLM_TOUCHTRIG=0 = not modelled (Run 12)
      // advanced random (2068): key 152 = "group.chance.group.chance...": spawns ONE of them, weighted -- RandTriggerGameObject::
      // getRandomGroupID: target = round(rand * total), the first whose running sum reaches it. As random 1912: the world's  GDLM_RSEED=<n> = another seed (Haunted #2 110398067: 5 = its wave, 4 its ship, 1 its swing, 0 its UFO)
      // seed picks (randPick), so the solve is on one branch. UNCHECKED in GD. GDLM_ARANDOM=0 = not modelled (Run 12, Glungus)
      if (kind === "arandom") { const a = String(p["152"] || "").split(".").map(Number); t.picks = [];
        for (let k = 0; k + 1 < a.length; k += 2) if (a[k] > 0) t.picks.push([a[k], a[k + 1] || 0]);
        t.group = t.picks.length ? t.picks[0][0] : 0; }
      if (kind === "touchreg") { t.tmode = +p["82"] || 0; t.hold = p["81"] === "1"; t.p2only = p["198"] === "2"; t.p1only = p["198"] === "1"; }
      // GDLM_ROOMS: the count trigger (1611) waits, once fired, for item 80 to reach 77, then activates (56 = 1: on and spawned)
      // or switches off group 51 (GJBaseGameLayer's count triggers call toggleGroupTriggered); the reverse trigger (1917)
      // turns the player round (m_speedModType -1: x runs the other way)
      if (kind === "count") { t.item = +p["80"] || 0; t.count = +p["77"] || 0; t.on = p["56"] === "1"; }
      if (kind === "coll") t.act = p["56"] === "1";
      // GDLM_ROOMS: the sequence trigger (3607): key 435 lists group.count pairs; each activation spawns the next group of the
      // list (a group with count n takes n activations). GLUNGUS's rhythm room: each hit takes the next note off the board
      if (kind === "seq") { const q = String(p["435"] || "").split(".").map(Number); t.seq = [];
        for (let i = 0; i + 1 < q.length; i += 2) for (let n = 0; n < Math.max(1, q[i + 1]); n++) t.seq.push(q[i]); }
      if (kind === "warp") t.mod = p["120"] !== undefined ? +p["120"] : 1;
      if (kind === "gravmod") { t.gmod = p["148"] !== undefined ? +p["148"] : 1; t.p2only = p["200"] === "1" && p["138"] !== "1"; t.p1only = p["138"] === "1" && p["200"] !== "1"; }
      if (!t.group && kind !== "scam" && kind !== "pickup" && kind !== "end" && kind !== "options" && kind !== "gravmod" && kind !== "warp" && kind !== "reverse" && kind !== "seq") return;
      // a touch trigger's box is 30x30 times its scale (32 uniform, 128/129 x/y, as hitboxes): Dash's touch spawns on
      // its invisible platforms (1268 at y 195, scale y 1.1) were missed by a mini cube standing on the platform (its
      // centre 24 above, the unscaled limit 15 + 9), so the next platform never rose (2026-11-24)
      const sc = +p["32"] || 1; t.hw = 15 * (p["128"] !== undefined ? +p["128"] : sc); t.hh = 15 * (p["129"] !== undefined ? +p["129"] : sc);
      // a turned touch trigger is met by its turned box (TURNTOUCH, touchMet)
      if (TURNTOUCH && t.touch && (o.rot || 0) % (ENV.GDLM_TURNTOUCH === "skew" ? 90 : 180) && (TURNTOUCH90 || (o.rot || 0) % 90)) { const q = -(o.rot || 0) * Math.PI / 180; t.obb = { cx: o.x, cy: o.y, c: Math.cos(q), s: Math.sin(q), hw: t.hw, hh: t.hh }; }
      // ...and one on its side by a plain box with its sides swapped, the player's box not turned (Dash 6781)
      else if (TURNTOUCH && t.touch && ENV.GDLM_TURNTOUCH !== "skew" && (o.rot || 0) % 180) { const h = t.hw; t.hw = t.hh; t.hh = h; }
      // 87 multi-trigger: a spawn-triggered trigger that may fire again each time it is spawned (else once)
      t.multi = p["87"] === "1";
      if (kind === "move") {
        t.dx = +p["28"] || 0; t.dy = +p["29"] || 0;
        // 100 move to target: the group moves so that its centre object (group 395; none: the group's own
        // first object) lands on group 71's object (138: on player 1), measured when it fires; 101 = 1 x only,
        // 2 y only (keys from the 2.2081 decompile's EffectGameObject save string). 397 "dynamic" (keeps
        // following a moving target) is not modelled: the target is read once.
        if (p["100"] === "1") { t.target = +p["71"] || 0; t.tcenter = +p["395"] || 0; t.tmode = +p["101"] || 0; t.tplayer = p["138"] === "1"; }
        // 58/59 lock to player X/Y: for the duration the group moves with the player (by the player's
        // own motion since the trigger fired), then stays where that left it (UNCHECKED against the
        // game; Spire's flipped-cube roof, 2026-11-23). Key 100 (move to target) is not modelled.
        t.lockX = p["58"] === "1"; t.lockY = p["59"] === "1";
        // an axis locked to the player has no move of its own (Portal #3 93878047 in GD, 2026-12-28, 1711: a block with 60 written beside the lock is where the lock alone puts it).
        // GDLM_LOCKONLY=0 = both
        if (ENV.GDLM_LOCKONLY !== "0") { if (t.lockX) t.dx = 0; if (t.lockY) t.dy = 0; }
        t.dur = Math.max(0, p["10"] !== undefined ? +p["10"] : NODUR) * C.TPS;
        // 141 lock to camera X (camera x follows the player's x: taken as the player's), 143 / 144 = mod X / Y (the group moves
        // by mod x the motion), duration -1 = locked for good (GLUNGUS's parallax spikes, group 1058 at mod -0.05: GD's probe run
        // 2026-12-15 died on one 22.3 units left of where it starts after the player went 451 on). 142 (camera Y): below;
        // the camera's y is not the player's. GDLM_CAMLOCK=0 = off (the old rule: 58 / 59 only, mod 1, duration as given).
        if (ENV.GDLM_CAMLOCK !== "0") { if (p["141"] === "1") { if (!t.lockX) t.lockCX = CAMLOCKX; t.lockX = true; }
          t.modX = p["143"] !== undefined ? +p["143"] : 1; t.modY = p["144"] !== undefined ? +p["144"] : 1;
          // 142 = lock to the camera's height: the group moves by mod Y the rise of the view's centre (Force #3 110772842 in GD, 2026-12-30, 21100-22211, mod 0.5: a chasing spike 284 up
          // where the camera had risen 573). ONE level. GDLM_CAMLOCKY=0 = it stays
          if (CAMLOCKY && p["142"] === "1" && !t.lockY) { t.lockC = true; t.dy = 0; }
          if ((t.lockX || t.lockY || t.lockC) && p["10"] !== undefined && +p["10"] < 0) t.lockDur = Infinity; }
        t.ease = +p["30"] || 0; t.rate = p["85"] !== undefined ? +p["85"] : 2;
      } else if (kind === "rotate") {
        // 68 degrees (clockwise) + 69 whole turns, about group 71's object (none: each object about
        // its own centre); 70 = lock the objects' own rotation
        t.deg = (+p["68"] || 0) + 360 * (+p["69"] || 0); t.center = +p["71"] || 0; t.lock = p["70"] === "1";
        // follow mode (394) on player 2 (200): the group stands turned as he is drawn, 402 degrees more (seatTurn)
        if (SEATTURN && p["394"] === "1" && p["200"] === "1" && p["397"] === "1") t.seat = +p["402"] || 0;
        // GD makes a rotate's first step 2 ticks after it fires (12-15 order lab, LABS.md: alone, in any object order, by x or by
        // spawn; a camera rotate / zoom / static camera move on the firing tick); GDLM_ROTLAG=<ticks> overrides
        t.lag = ROT_HIT;
        t.dur = Math.max(0, p["10"] !== undefined ? +p["10"] : NODUR) * C.TPS;
        t.ease = +p["30"] || 0; t.rate = p["85"] !== undefined ? +p["85"] : 2;
      } else if (kind === "scale") {
        // scale (2067): 150 / 151 = x / y factors (153 / 154 = divide by them), about group 71's object (none: each object
        // about its own centre); the factor goes linearly from 1 to it over 10 s, an object's offset from the centre
        // grows with it, and so does its hitbox (GDLM 82's run, 2026-11-29: x2 in 1 s, x = centre + offset x scale)
        t.sx = p["150"] !== undefined ? +p["150"] : 1; t.sy = p["151"] !== undefined ? +p["151"] : 1;
        // GD plays a factor under 0.01 as 0.01: a saw made 0.001 of its size, then divided by 0.01, is a full-size saw again (137750763, t833)
        if (SCALEMIN) { if (t.sx && Math.abs(t.sx) < 0.01) t.sx = 0.01; if (t.sy && Math.abs(t.sy) < 0.01) t.sy = 0.01; }
        // its first step comes a tick after it fires (Astro 139882519 in GD, 2026-12-30: 50 pieces at five moments of two scales, 0.0 off; without the tick up to 12.7). GDLM_SCALELAG=0 = at once
        t.lag = SCALELAG; if (p["153"] === "1" && t.sx) t.sx = 1 / t.sx; if (p["154"] === "1" && t.sy) t.sy = 1 / t.sy;
        t.center = +p["71"] || 0;
        t.dur = Math.max(0, p["10"] !== undefined ? +p["10"] : NODUR) * C.TPS;
        t.ease = +p["30"] || 0; t.rate = p["85"] !== undefined ? +p["85"] : 2;
      } else if (kind === "follow") {
        // follow (1347): for its duration the group moves by group 71's own movement since it fired, times
        // 72 (x) and 73 (y) (default 1). UNCHECKED in the game.
        t.fgroup = +p["71"] || 0; t.fx = p["72"] !== undefined ? +p["72"] : 1; t.fy = p["73"] !== undefined ? +p["73"] : 1;
        t.dur = Math.max(0, p["10"] !== undefined ? +p["10"] : NODUR) * C.TPS;
        if (!t.fgroup) return;
      } else if (kind === "random") {
        // random (1912): spawns group 51 with chance 10 (%), else group 71 (keys confirmed by GDLM 82's run, 2026-11-29).
        // Which one is a branch: the world's seed (w.rseed, default 0) picks it with randPick (lib/vfx.js the same), so a
        // route is checked against every branch by running it under several seeds (tools/randbranch.js)
        t.groupB = +p["71"] || 0; t.chance = p["10"] !== undefined ? +p["10"] : 50;
      } else if (kind === "stop") t.smode = +p["580"] || 0;  // 580: 0 stop, 1 pause, 2 resume (2.2; ASSUMED key)
      else if (kind === "toggle") t.on = p["56"] === "1";
      // the toggle orb (1594, a "custom ring"): taken like an orb (a press while touching it, useOrb), it does not move the
      // player; it toggles group 51 on (56 = 1) or off, and switching it on also SPAWNS it; 504 = spawn only (GD 2.2081
      // decompile: GJBaseGameLayer::activateCustomRing -> toggleGroupTriggered(group, activate) = toggleGroup + spawnGroup
      // when activate; RingObject keys 56 / 504). Firework's first part needs it (2026-12-03, DIFFICULTY.md "The Top 1 ladder")
      else if (kind === "ring") { t.on = p["56"] === "1"; t.spawnOnly = p["504"] === "1"; }
      // the teleport trigger (3022, GD 2.2): fired (x, touch or spawned) it puts the player on group 51's object, speed kept,
      // with the teleport options (354 gravity, 345 / 346 force) as the 2902 portal (knowledge/teleport_keys.md). 2026-12-08,
      // the rated ladder: Dreams (141079854) dies 2.3% in, past a 3022 at x 368 that should have lifted it out of its intro
      // room. UNCHECKED in GD (a lab: LABS.md). GDLM_TP3022=0 = not modelled (the old sim)
      else if (kind === "tp") { if (ENV.GDLM_TP3022 === "0") return; t.o = o; }
      // area move (3006, GD 2.2): while on, each object of group 51 is offset by (1 - ease(r)) x its move, r = its distance
      // to the centre / 222 length (262: 0 radial, 1 x, 2 y; front / back scaled by 263 / 264, 282 deadzone), 276 inbound
      // = 1 - r; the move is 218 at angle 231 (0 = down) or, with 241, 237 / 239; 287 relative = away from the centre.
      // Centre: group 71's object, or 538 -1 P1 / -2 P2 / -3 the camera's centre. A later one with the same 225 effect id
      // replaces it. Keys and formula from the 2.2081 decompile (EnterEffectObject::getSaveString,
      // GJBaseGameLayer::processAreaMoveGroupAction); 45 of the 57 rated ladder levels use it. Checked in GD
      // 2026-12-25 (tools/arealab.js, knowledge/labs/gdlm_area_lab_run1.jsonl.gz).
      // GDLM_AREA=0 = not modelled
      else if (kind === "area") {
        const n = (k, d) => p[k] !== undefined ? +p[k] : d;
        Object.assign(t, { dist: n("218", 0), ang: n("231", 0), xy: p["241"] === "1", mx: n("237", 0), my: n("239", 0), len: n("222", 0) | 0,
          off: n("220", 0), offY: n("252", 0), dir: n("262", 0), mf: n("263", 1), mb: n("264", 1), dz: n("282", 0), inb: p["276"] === "1",
          rel: p["287"] === "1", rfade: n("288", 0), two: p["283"] === "1", eid: n("225", 0), ein: n("242", 0), rin: n("243", 2),
          eout: n("248", 0), rout: n("249", 2), eo: p["261"] === "1", center: ENV.GDLM_AREASPEC !== "0" && n("538", 0) < 0 ? 0 : n("71", 0), spec: n("538", 0),   // both named: the player / camera wins (Celebration Station 143564993 in GD, 2026-12-28, 7693: spikes 4.6 up near the player, not 90). GDLM_AREASPEC=0 = the group
          delay: (+p["63"] || 0) * C.TPS });
        // area scale (3008; processAreaTransformGroupAction): the same ratio, each object's scale (its hitbox) times
        // (s - 1)(1 - ease) + 1, s = 233 in x and 235 in y; no move. UNCHECKED in GD; GDLM_ASCALE=0 = off (2026-12-13)
        // a scale that is not written is 0 (GD writes a 1 out: 116284799 has 235 = 1 and no 233): Swaggy 152702190 in GD, 2027-01-02, 13370: an upside-down cube lands on two blocks side by side and on
        // their copies, squeezed to lines round the player; the right one's line is out of reach, so the left one is met first and the jump snap takes him 2 back. GDLM_ASCALEZERO=0 = 1
        if (id === 3008) { const z = ENV.GDLM_ASCALEZERO === "0" ? 1 : 0; t.ascale = true; t.asx = n("233", z); t.asy = n("235", z); }
        // area turn (3007): the same ratio, each object turned about its own middle by key 270 (1 - ease). WORLDWIDE (145352194) has
        // three, one on an orb's group. UNCHECKED in GD until the area turn lab runs (LABS.md); GDLM_AROTATE=0 = off (2026-12-25)
        if (id === 3007) { t.aturn = true; t.deg = n("270", 0); }
        // the random part of each value, per object (areaVary)
        if (AREAVAR) { const V = [["len", 0, "223"], ["off", 1, "221"], ["offY", 2, "253"], ["dist", 6, "219"], ["ang", 7, "232"], ["mx", 8, "238"], ["my", 9, "240"]].map(([k, c, key]) => [k, c, n(key, 0)]).filter(q => q[2]); if (V.length && id === 3006) t.vary = V; }
        t.akind = id; t.ags = groupsOf(o);
        t.eidk = t.eid ? id + ":" + t.eid : 0;   // an effect id replaces inside its own kind of trigger: UNCHECKED, in the same lab
      }
      else t.delay = (+p["63"] || 0) * C.TPS;
      if (kind === "aedit") readAreaEdit(t, p);
      if (kind === "spawn" && p["441"] === "1" && (SPAWNDELAY || SPAWNORD || ROOMS)) t.ordered = true;
      // in a turned frame (frameWorld) a move's offset, a lock's axis, a turn's sense and a touch box turn with it
      if (fx) {
        const h = HEAD[fx];
        if (kind === "move") { const dx = t.dx, dy = t.dy; t.dx = dx * h.T[0] + dy * h.T[1]; t.dy = dx * h.U[0] + dy * h.U[1];
          if (fx >= 2) { const lx = t.lockX; t.lockX = t.lockY; t.lockY = lx; const mx = t.modX; t.modX = t.modY; t.modY = mx; } }
        if (kind === "rotate" && h.mirror) t.deg = -t.deg;
        if (fx >= 2 && !(TURNTOUCH && t.touch)) { const hw = t.hw; t.hw = t.hh; t.hh = hw; }   // a touch box is turned by the frame's own turn above (o.rot)
      }
      list.push(t);
    });
    list.forEach((t, k) => { t.k = k; });
    const byX = list.filter(t => !t.touch && !t.spawned && t.kind !== "ring").sort((a, b) => a.x - b.x);
    const touch = list.filter(t => t.touch && !t.spawned && t.kind !== "ring");
    const byGroup = new Map();  // spawn-triggered triggers, by the groups they are in
    for (const t of list) if (t.spawned) for (const g of t.groups) { if (!byGroup.has(g)) byGroup.set(g, []); byGroup.get(g).push(t); }
    if (REMAP) remapSpawns(objects, list, byGroup);
    const lock = list.filter(t => t.lockX || t.lockY || t.lockC), follow = list.filter(t => t.kind === "follow"), pf = list.filter(t => t.kind === "pfollow");
    const T = { list, byX, touch, byGroup, lock: lock.length ? lock : null, follow: follow.length ? follow : null, pf: pf.length ? pf : null,
      pfHist: pf.reduce((m, t) => Math.max(m, Math.ceil(t.pdly * C.TPS)), 0) };
    T.afS = list.filter(t => t.kind === "afollow" && t.afS); if (!T.afS.length) T.afS = null;
    T.afHist = T.afS ? T.afS.reduce((m, t) => Math.max(m, t.afP ? Math.round(t.afS.dly * C.TPS) : 0), 0) : 0;
    T.af = null; for (const t of list) if (t.kind === "afollow") { if (!T.af) T.af = new Map(); if (!T.af.has(t.group)) T.af.set(t.group, []); T.af.get(t.group).push(t); }
    T.area = null; for (const t of list) if (t.kind === "area") { if (!T.area) T.area = new Map(); if (!T.area.has(t.group)) T.area.set(t.group, []); T.area.get(t.group).push(t); }
    T.ringOf = new Map(); for (const t of list) if (t.kind === "ring") T.ringOf.set(t.i, t);   // toggle orbs by object index
    T.rings = T.ringOf.size > 0;   // a press may switch groups (as a listener does): the solvers' keys carry what is on
    T.listen = list.some(t => t.kind === "event" || t.kind === "coll");
    T.evMore = ENV.GDLM_EVENTS !== "0" && list.some(t => t.kind === "event" && [...t.events].some(e => e !== 69 && e !== 70));
    T.cgroups = []; for (const o of objects) if (o.id === 1816) for (const g of groupsOf(o)) T.cgroups.push(g);
    // state blocks (3640): touched by the player's box, the edge counts, one spawns the triggers in group 51; left, those in group 71. Treasure #3 116662608 in GD, 2026-12-30, 6126-6160: he lands
    // on a block whose top is level with the state block's, and it sinks 6 under him; ONE sighting of the entering, leaving after key 71 UNCHECKED. GDLM_STATEBLOCK=0 = not modelled
    T.states = ENV.GDLM_STATEBLOCK === "0" ? null : objects.map((o, i) => ({ o, i })).filter(e => e.o.id === 3640).map(({ o, i }) => { const p = o.props || {}, sc = +p["32"] || 1;
      const e = { o, i, groups: groupsOf(o), on: +p["51"] || 0, out: +p["71"] || 0, hw: 15 * (p["128"] !== undefined ? +p["128"] : sc), hh: 15 * (p["129"] !== undefined ? +p["129"] : sc) };
      e.rots = list.filter(t => (t.kind === "rotate" || t.kind === "scale") && e.groups.includes(t.group)); if (!e.rots.length) e.rots = null; return e; });
    if (T.states && !T.states.length) T.states = null;
    if (!fx) T.queue = buildQueue(objects, T);
    return T;
  }
  // cocos2d's easings, as GD's move trigger uses them (r = the "easing rate"; the period for elastic)
  // a natural cubic spline through (xs, ys) (tk::spline's default: second derivative 0 at both ends): returns f(x);
  // equal xs (a 0 s key) are nudged apart
  function natSpline(xs0, ys) {
    const n = xs0.length, xs = xs0.slice(); for (let i = 1; i < n; i++) if (xs[i] <= xs[i - 1]) xs[i] = xs[i - 1] + 1e-6;
    const h = [], al = [0], l = [1], mu = [0], z = [0], c = new Array(n).fill(0), b = [], d = [];
    for (let i = 0; i < n - 1; i++) h[i] = xs[i + 1] - xs[i];
    for (let i = 1; i < n - 1; i++) al[i] = 3 / h[i] * (ys[i + 1] - ys[i]) - 3 / h[i - 1] * (ys[i] - ys[i - 1]);
    for (let i = 1; i < n - 1; i++) { l[i] = 2 * (xs[i + 1] - xs[i - 1]) - h[i - 1] * mu[i - 1]; mu[i] = h[i] / l[i]; z[i] = (al[i] - h[i - 1] * z[i - 1]) / l[i]; }
    for (let j = n - 2; j >= 0; j--) { c[j] = z[j] - mu[j] * c[j + 1]; b[j] = (ys[j + 1] - ys[j]) / h[j] - h[j] * (c[j + 1] + 2 * c[j]) / 3; d[j] = (c[j + 1] - c[j]) / (3 * h[j]); }
    return x => { let j = 0; while (j < n - 2 && x > xs[j + 1]) j++; const u = x - xs[j]; return ys[j] + b[j] * u + c[j] * u * u + d[j] * u * u * u; };
  }
  // where a keyframe animation's path puts its group el seconds after it fired: [dx, dy] from the first key
  function kfOffset(t, el) {
    const K = t.keys; let i = 0, rem = el, P;
    while (i < K.length - 1 && (K[i].d <= 0 || rem >= K[i].d)) { if (K[i].d > 0) rem -= K[i].d; i++; }
    if (i >= K.length - 1) P = [K[K.length - 1].x, K[K.length - 1].y];
    else { const q = ease(K[i].e, K[i].r, rem / K[i].d);
      P = t.splX ? [t.splX(K[i].t + q * K[i].d), t.splY(K[i].t + q * K[i].d)] : [K[i].x + (K[i + 1].x - K[i].x) * q, K[i].y + (K[i + 1].y - K[i].y) * q]; }
    return [(P[0] - K[0].x) * t.xm, (P[1] - K[0].y) * t.ym];
  }
  const EXPIN = ENV.GDLM_EXPIN !== "0" ? 0.001 : 0;
  function ease(type, r, t) {
    if (t <= 0) return 0;
    if (t >= 1) return type === 11 ? 1 - EXPIN : 1;
    const PI = Math.PI;
    const bo = u => u < 1 / 2.75 ? 7.5625 * u * u : u < 2 / 2.75 ? 7.5625 * (u -= 1.5 / 2.75) * u + 0.75
      : u < 2.5 / 2.75 ? 7.5625 * (u -= 2.25 / 2.75) * u + 0.9375 : 7.5625 * (u -= 2.625 / 2.75) * u + 0.984375;
    const per = r > 0 ? r : 0.3, sh = per / 4;
    switch (type) {
      case 1: { const u = t * 2; return u < 1 ? 0.5 * Math.pow(u, r) : 1 - 0.5 * Math.pow(2 - u, r); }
      case 2: return Math.pow(t, r);
      case 3: return Math.pow(t, 1 / r);
      case 4: { const u = t * 2 - 1; return u < 0 ? -0.5 * Math.pow(2, 10 * u) * Math.sin((u - sh) * 2 * PI / per)
                                                 : Math.pow(2, -10 * u) * Math.sin((u - sh) * 2 * PI / per) * 0.5 + 1; }
      case 5: { const u = t - 1; return -Math.pow(2, 10 * u) * Math.sin((u - sh) * 2 * PI / per); }
      case 6: return Math.pow(2, -10 * t) * Math.sin((t - sh) * 2 * PI / per) + 1;
      case 7: return t < 0.5 ? (1 - bo(1 - 2 * t)) * 0.5 : bo(2 * t - 1) * 0.5 + 0.5;
      case 8: return 1 - bo(1 - t);
      case 9: return bo(t);
      case 10: { const u = t * 2; return u < 1 ? 0.5 * Math.pow(2, 10 * (u - 1)) : 0.5 * (2 - Math.pow(2, -10 * (u - 1))); }
      case 11: return Math.pow(2, 10 * (t - 1)) - EXPIN;
      case 12: return 1 - Math.pow(2, -10 * t);
      case 13: return -0.5 * (Math.cos(PI * t) - 1);
      case 14: return 1 - Math.cos(t * PI / 2);
      case 15: return Math.sin(t * PI / 2);
      case 16: { const o = 2.5949095, u = t * 2; return u < 1 ? (u * u * ((o + 1) * u - o)) / 2 : ((u - 2) * (u - 2) * ((o + 1) * (u - 2) + o)) / 2 + 1; }
      case 17: { const o = 1.70158; return t * t * ((o + 1) * t - o); }
      case 18: { const o = 1.70158, u = t - 1; return u * u * ((o + 1) * u + o) + 1; }
      default: return t;
    }
  }
  // A trigger can be live more than once (87 multi-trigger, spawned again): its first firing is keyed k in
  // s.fired, the n-th repeat "k.n" (s.nfire[k] = repeats so far). keysOf lists them.
  // A STOP TRIGGER THAT PAUSES (580 = 1) HOLDS A LOCK TO THE PLAYER TOO: the group stays where it is on that tick (Astro 139882519 in GD, 2026-12-30, 10833: a platform locked to a
  // falling ball's x and y, its y lock paused at x 14835; watched on every tick). A resume (580 = 2) goes on from where he is then: UNMEASURED. GDLM_LOCKPAUSE=0 = a pause does nothing to a lock
  const LOCKPAUSE = ENV.GDLM_LOCKPAUSE !== "0";
  const lockHeld = (s, t) => LOCKPAUSE && !!s.paused && s.paused[t.k] !== undefined;
  const lockOn = (s, t, L) => { s.lockAt = Object.assign({}, s.lockAt); s.lockAt[t.k] = [L[0] + s.x - L[2], L[1] + s.y - L[3]]; };
  // A TELEPORT PORTAL (747) IS NO STEP OF HIS: a group locked to player 1's height stays behind when he goes through one, and goes on with his steps from there (Astro 139882519 in GD,
  // 2026-12-30, 10780: he jumps 205 down, the platform locked to him does not; watched on every tick). Player 2's teleport, a lock to x, the 2902 and 3022: UNMEASURED, left. GDLM_LOCKTP=0 = it jumps with him
  const LOCKTP = ENV.GDLM_LOCKTP !== "0";
  const locksStay = (w, s, dy) => { if (!LOCKTP || !s.lockAt || !w.trig || !w.trig.lock || DUAL_API.trigX != null) return;
    for (const t of w.trig.lock) { const L = t.lockY && s.lockAt[t.k]; if (!L || L.length > 2 || L.held) continue; s.lockAt = Object.assign({}, s.lockAt); s.lockAt[t.k] = [L[0], L[1] + dy]; } };
  const keysOf = (s, t) => { const n = (s.nfire && s.nfire[t.k]) || 0, out = [t.k]; for (let i = 1; i <= n; i++) out.push(t.k + "." + i); return out; };
  const trigOf = (w, k) => w.trig.list[parseInt(k, 10)];
  // where an object is now (its groups' moves; rotates not included): for move-to-target
  function objNow(w, s, o) { let x = o.x, y = o.y; for (const g of groupsOf(o)) { const v = groupOffset(w, s, g); x += v[0]; y += v[1]; } return [x, y]; }
  // where an object is now, advanced follows counted (a teleport trigger's target that follows something: Spider #3). UNMEASURED. GDLM_TPAF=0 = its moves only
  // WHAT FOLLOWS PLAYER 2 IS SET IN A CHAIN: a group on him stands by him, a group on that one where it was a tick ago (the block over player 1's head: the same play, 6519). A teleport onto it is made before
  // the followers are moved on, so it sees them a tick old: player 1 is two ticks behind from 3083, one from 10299. GD's rows show him on it: it moves him at the end of a tick, we at the start of the next,
  // the same way on. What follows player 1: left. GDLM_RIDELAG=0 = no lag
  const RIDELAG = ENV.GDLM_RIDELAG !== "0";
  const rideWalk = (w, s) => { const T = w.trig; if (T.af2 === undefined) { const B = w.base || w, G = new Set(T.af ? B.objects.filter(o => groupsOf(o).some(g => T.af.has(g))).flatMap(groupsOf) : []); T.af2 = T.list.some(t => t.afP2); T.rides = T.af2 && T.list.some(t => t.kind === "tp" && G.has(t.group)); }
    if (!T.af2 || DUAL_API.trigX != null) return; const q = DUAL_API.p2xy; s.rdH = DUAL_API.p2H = q ? (s.rdH || []).slice(-5).concat([[q[0], q[1], q[2] && q[2].rot || 0]]) : undefined; };
  // ... and such a ride begins for player 1 also when it is player 2 who touches the spawn trigger of its loop (the same play, 10299: player 1's smaller box is not there yet). GDLM_RIDEP2=0 = player 2 is moved
  const RIDEP2 = ENV.GDLM_RIDEP2 !== "0";
  // A SEAT THAT TURNS WITH PLAYER 2: a rotate trigger in follow mode gives the group his drawn rotation (plus key 402) for as long as it is on, so what follows him stands round him at that angle, as old
  // as his place (the same play, run18ab, 10318-12065: within 0.01 degrees; over his head until 10605, under his feet with 180 more from 10606). GDLM_SEATTURN=0 = it never turns
  const SEATTURN = ENV.GDLM_SEATTURN !== "0";
  const seatTurn = (w, s, g, q) => { const T = w.trig; if (T.seats === undefined) { T.seats = null; for (const t of T.list) if (t.seat !== undefined) { if (!T.seats) T.seats = new Map(); if (!T.seats.has(t.group)) T.seats.set(t.group, []); T.seats.get(t.group).push(t); } }
    const L = T.seats && T.seats.get(g); if (!L) return null; let at = -1, add = 0;
    for (const t of L) for (const k of keysOf(s, t)) { const v = s.fired[k]; if (v !== undefined && v < s.tick && v > at && !(s.stopped && s.stopped[k] !== undefined)) { at = v; add = t.seat; } }
    if (at < 0) return null; const b = s.p2 || (DUAL_API.trigX != null ? s : DUAL_API.p2xy && DUAL_API.p2xy[2]); return (q.length > 2 ? q[2] : b && b.rot || 0) + add; };
  const touchP2 = (w, s, t, met) => { const q = DUAL_API.p2xy; if (!RIDEP2 || !w.trig.rides || t.kind !== "spawn" || DUAL_API.trigX != null || !q || !q[2]) return false;
    let dx = 0, dy = 0; if (t.mv) { const P = poseOf(w, s, t.mv.o, t.mv.gs, t.mv.rots, poseCache(w, s)); dx = P[0] - t.x; dy = P[1] - t.y; } return met(t, { x: q[0] - dx, y: q[1] - dy, mode: q[2].mode, rot: q[2].rot }, halfOf(q[2])); };
  let afTele = 0; const rideAt = (w, s, o) => { afTele = 1; try { return followNow(w, s, o); } finally { afTele = 0; } };
  const followNow = (w, s, o) => ENV.GDLM_TPAF !== "0" && w.trig && w.trig.af && groupsOf(o).some(g => w.trig.af.has(g)) ? poseOf(w, s, o, groupsOf(o), null, new PoseCache(new Map())) : objNow(w, s, o);
  function targetDelta(w, s, t) {
    const c = w.groupObj && w.groupObj.get(t.tcenter || t.group), g = w.groupObj && w.groupObj.get(t.target);
    if (!c || (!g && !t.tplayer)) return [0, 0];
    const [cx, cy] = objNow(w, s, c), [tx, ty] = t.tplayer ? [s.x, s.y] : objNow(w, s, g);
    return [t.tmode === 2 ? 0 : tx - cx, t.tmode === 1 ? 0 : ty - cy];
  }
  // a random trigger's draw in [0, 1): a hash of the seed, the trigger's object index and its n-th firing (the same in
  // lib/vfx.js, so the viewer shows the branch the sim takes)
  // ...but one that has nine chances in ten is taken: that is what GD does nine times in ten (124602136, 2219: 99 to 1, our draw was the 1, a block
  // came down and switched on a half speed portal the game never had). GDLM_RANDSURE=0 = the draw
  const RANDSURE = ENV.GDLM_RANDSURE !== "0";
  function randPick(seed, i, n) {
    let h = (Math.imul(seed | 0, 0x9E3779B1) ^ Math.imul(i + 1, 0x85EBCA77) ^ Math.imul(n + 1, 0xC2B2AE3D)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x7FEB352D) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x846CA68B) >>> 0; h = (h ^ (h >>> 16)) >>> 0;
    return h / 4294967296;
  }
  // a spawn's delay is in seconds, not whole ticks: what it spawns acts on the tick the wait is over in, and the part of a tick left
  // over counts on in the next hop, so a spawn loop of four 0.144425 s waits laps in 138.65 ticks, not 140 (community level 152554545
  // in GD, 2026-12-25, ticks 46-1375). GDLM_SPAWNCARRY=0 = every hop of a loop rounded up to a whole tick
  const SPAWNCARRY = ENV.GDLM_SPAWNCARRY !== "0";
  // a loop whose wait is under a tick (0.0001 s) goes round once every tick, as GD looks at a delayed spawn again a step later; it had gone
  // round once and died, "the same tick twice". Gauntlet of Spider #3 133405788: a teleport trigger in such a loop holds player 1 in the air
  // from x 2655 to 8085. What acts at once leaves no record to count, so the cap does not end it. GDLM_TICKLOOP=0 = the loop dies
  const TICKLOOP = ENV.GDLM_TICKLOOP !== "0", ATONCE = new Set(["tp", "icmp", "spawn"]);
  const ONCEWAIT = ENV.GDLM_ONCEWAIT !== "0";
  // a stop trigger on a spawn trigger's group also ends the wait it is in: the loop goes no further round (Project Muse 31912642 stops its three score checks before it
  // takes the points off for show; else no way is left at its end). Entries of s.pend: [tick, trigger, depth, sender]. GDLM_STOPWAIT=0 = the next round still comes
  // ... a stop trigger that pauses (580 = 1) ends a waiting call too: a loop that teleports player 1 every tick is over from its tick (Spider #3 133405788 in GD, 2027-01-01, 6519). Only where nothing
  // resumes that group, the call of the same tick with it: what a resume does to the call is UNMEASURED. GDLM_PAUSEWAIT=0 = the call comes all the same
  const PAUSEWAIT = ENV.GDLM_PAUSEWAIT !== "0";
  const STOPWAIT = ENV.GDLM_STOPWAIT !== "0"; let SENDER = -1;
  // The record of what has fired, in a level with many triggers: the last firings on top of a shared base, so a tick on which
  // something fires copies at most 256 of them, not every trigger fired so far (a decorated 4-minute level fires 11,600: 5 s
  // for one run of its route, 0.8 s with this; a turning tower 50,000: 37 s and 4 GB; PERF.md "What has fired, in two layers").
  // Reading a key, `in` and for-in see everything; Object.keys and spread see only the last ones, so whoever needs them all goes
  // through firedAll (JSON does so by itself: a saved state is the plain record). GDLM_FIREDLAYER=0 = always the plain copy.
  // A level whose triggers fire without a pause rebuilt the whole record every few ticks: a middle layer keeps both copies small (Project Muse 31912642). GDLM_FIRED3=0 = two layers
  const MIDN = Symbol("mid"), FIRED3 = ENV.GDLM_FIRED3 !== "0";
  const OWN = Symbol("own"), FIREDLAYER = ENV.GDLM_FIREDLAYER !== "0", LAYER_FROM = 512;
  const FIRED = Object.defineProperty({}, "toJSON", { value: function () { return firedAll(this); } });
  function layerFired(f) {
    const n = f ? f[OWN] : 0;
    if (FIRED3 && f && (n === undefined || n >= 64)) {   // three layers: the last 64, up to 2048 before them, all the rest
      let base, mid; const m = n === undefined ? null : Object.getPrototypeOf(f);
      if (m && m[MIDN] !== undefined && m[MIDN] + n < 2048) { mid = Object.assign(Object.create(Object.getPrototypeOf(m)), m, f); mid[MIDN] = m[MIDN] + n; delete mid[OWN]; }
      else { base = Object.assign(Object.create(FIRED), firedAll(f)); mid = Object.create(base); mid[MIDN] = 0; }
      const c = Object.create(mid); c[OWN] = 0; return c;
    }
    if (n !== undefined && n < 256) { const c = Object.assign(Object.create(f ? Object.getPrototypeOf(f) : FIRED), f); c[OWN] = n; return c; }
    const c = Object.create(Object.assign(Object.create(FIRED), firedAll(f))); c[OWN] = 0; return c;
  }
  // the whole record as one plain object, its keys in the order one plain record would have
  function firedAll(f) {
    if (!f || f[OWN] === undefined) return f;
    const m = Object.getPrototypeOf(f), c = Object.hasOwn(m, MIDN) ? Object.assign({}, Object.getPrototypeOf(m), m, f) : Object.assign({}, m, f); delete c[OWN]; delete c[MIDN]; return c;
  }
  // the lock-to-player moves a state still has to follow: fired, and not over before the earliest tick this record of firings was
  // asked at (the rest wrote where they ended down then). A dressed level has 155 of them, each looked up on every tick before
  const LOCKS = new WeakMap();
  // an endless lock to the player (move time -1) is watched for as long as it runs, so a stop trigger aimed at its own group ends it and what it carried
  // stays there (116662608 in GD, watched, 2026-12-28: a board follows the cube until a stop at x 2685, tick 2138, and is left behind; the sim kept it under
  // him, and a ball landed on it at 3595). GDLM_LOCKSTOP=0 = an endless lock is never stopped
  // a group locked to the camera's x (141) goes by the view's centre: a zoom, the camera's x offset and a static camera move it, not only the player ("lost in a dream" 146197533 in GD, camera logged,
  // 2026-12-30, 14270-14540: the view stands at a static camera's target while the cube runs on, and a big thorn locked to it stays 100 behind). GDLM_CAMLOCKX=0 = by the player
  const CAMLOCKX = ENV.GDLM_CAMLOCKX !== "0", camMidX = (w, s) => s.cxv !== undefined ? s.cxv : viewX(w, s);
  const CAMLOCKY = ENV.GDLM_CAMLOCKY !== "0", camMid = (w, s) => s.cyv !== undefined ? s.cyv + viewUp(w, s) : s.y;
  const LOCKSTOP = ENV.GDLM_LOCKSTOP !== "0";
  function locksOf(T, s) {
    let c = LOCKS.get(s.fired);
    if (!c || c.T !== T || c.tick > s.tick) { c = { T, tick: s.tick, list: T.lock.filter(t => (LOCKSTOP && t.lockDur !== undefined ? t.lockDur : t.dur) + 1 > lockAge(s, s.fired[t.k])) }; LOCKS.set(s.fired, c); }
    return c.list;
  }
  // fire what the player has reached this tick (s.fired: key -> the tick it acts from; s.off: group ->
  // toggled off; all copied on write, so states can share them)
  // GDLM_TURNTOUCH: a touch trigger turned off the grid fires when its turned box and the player's turned box meet, like an orb
  // (152803582 in GD: a long 901 at -27 degrees fired 10 ticks after the box round it was entered). =0: the upright box
  const TURNTOUCH = ENV.GDLM_TURNTOUCH !== "0"; const TURNTOUCH90 = ENV.GDLM_TURNTOUCH === "box90" || ENV.GDLM_TURNTOUCH === "flat";
  // a touch trigger only touched edge to edge is met, as a saw or an orb is: Acid #3 (124602136 in GD, 2385) lands on a block with a toggle inside it,
  // which puts a block right over the cube's head, so the held button's jump goes nowhere. GDLM_TOUCHEDGE=0 = they must overlap
  const TOUCHMOVE = ENV.GDLM_TOUCHMOVE !== "0";
  const TOUCHEDGE = ENV.GDLM_TOUCHEDGE !== "0" ? 1e-3 : 0;
  const touchMet = (t, s, k) => t.obb ? obbHit2(t, s.x, s.y, k, s.mode === "wave" || ENV.GDLM_TURNTOUCH === "flat" ? 0 : s.rot) : Math.abs(t.x - s.x) < t.hw + k + TOUCHEDGE && Math.abs(t.y - s.y) < t.hh + k + TOUCHEDGE;
  function touchMoved(w, t, s, k) {
    if (Math.abs(t.x - s.x) > t.mv.r) return false;
    const P = poseOf(w, s, t.mv.o, t.mv.gs, t.mv.rots, poseCache(w, s)), dx = P[0] - t.x, dy = P[1] - t.y;
    const met = y => touchMet(t, { x: s.x - dx, y: y - dy, mode: s.mode, rot: s.rot }, k);
    return met(s.y) || s.bumpY !== undefined && met(s.bumpY);
  }
  // a spawn whose wait ends on a tick acts after what the player passes and touches on it: Project Muse 31912642 in GD, 2026-12-30, 6147: a missed note takes 1000 off for one tick, the round of
  // the level's checking loop that ends on it sees it and switches the spikes on. GDLM_WAITLAST=0 = before
  const WAITLAST = ENV.GDLM_WAITLAST !== "0";
  function fireTriggers(w, s, inp) {
    const T = w.trig;
    if (!T || (!T.list.length && !(w.base || w).trig.queue)) return;
    const GONLY = !!(w.base || w).playOnly;
    let fired = null, togs = null;
    const cow = name => { s[name] = Object.assign({}, s[name]); };
    // a trigger in a group a toggle switched off does not fire when passed, touched or spawned (GDLM 104 v2 in GD: a 1912
    // random's spawn-only link in an off group did nothing; RANDOM_LAYOUTS.md)
    const offT = t => !!(s.off && t.groups.some(g => s.off[g]));
    const fire = (t, tick, depth) => {
      if ((depth || 0) > 40 || ((GAMEONLY || GONLY) && !t.live)) return;
      // GDLM_ROOMS: a delayed trigger is checked against the groups switched off when its time comes, not when it was spawned
      // (GLUNGUS's fishing: the toggle that arms the lose spike sits in group 140, off at the spawn and switched on 1.5 s later)
      if (depth && offT(t) && !(ROOMS && tick > s.tick && INSTANT.has(t.kind))) return;
      // the ones that act in one tick wait for a spawn's delay in s.pend: they acted the moment the spawn was read (a level's
      // delayed end cleared it on tick 12, skydive lab 2026-12-23). GDLM_ONCEWAIT=0 = the old rule
      const late = SPAWNCARRY ? tick >= s.tick + 0.9999 : tick > s.tick;
      if (late && ONCEWAIT && (t.kind === "end" || t.kind === "tp" || t.kind === "options" || t.kind === "gravmod" || t.kind === "warp")) { s.pend = (s.pend || []).concat([[tick, t.k, 0, SENDER]]); return; }
      if (!fired) fired = FIREDLAYER && T.list.length >= LAYER_FROM ? layerFired(s.fired) : Object.assign({}, firedAll(s.fired));
      // a delayed spawn's instant triggers wait for their tick (GDLM_ROOMS); a non-multi one waits once
      if (ROOMS && late && INSTANT.has(t.kind)) {
        if (fired[t.k] !== undefined && !t.multi) return;
        if (!t.multi && s.pend && s.pend.some(p => p[1] === t.k)) return;
        s.pend = (s.pend || []).concat([[tick, t.k, 1, SENDER]]); return;
      }
      let key = t.k;
      if (fired[t.k] !== undefined) {
        if (!t.multi) return;
        // a repeat that acts later waits in s.pend for its tick (spawn loops would run away otherwise)
        if (late) { s.pend = (s.pend || []).concat([[tick, t.k, 0, SENDER]]); return; }
        const n = (s.nfire && s.nfire[t.k]) || 0;
        if (TICKLOOP && SPAWNCARRY && depth && tick > s.tick + 1e-4 && fired[n ? t.k + "." + n : t.k] === Math.floor(tick + 1e-4)) {
          if (!(s.pend && s.pend.some(q => q[1] === t.k && q[0] === s.tick + 1))) s.pend = (s.pend || []).concat([[s.tick + 1, t.k, 1, SENDER]]); return; }
        // a cap against runaway spawn loops; a listener's spawns (a press, a collision) come from the player, not a loop, so
        // their level gets a far higher one (a ship part's hover fires the laser hundreds of times: GDLM 95, STORYFIGHT.md)
        if (n >= (T.listen ? 4096 : LOOPCAP) || fired[n ? t.k + "." + n : t.k] === (SPAWNCARRY ? Math.floor(tick + 1e-4) : tick)) return;   // the same tick twice is one firing
        if (TICKLOOP && ATONCE.has(t.kind)) key = n ? t.k + "." + n : t.k;
        else { cow("nfire"); s.nfire[t.k] = n + 1; key = t.k + "." + (n + 1); }
      }
      fired[key] = SPAWNCARRY ? Math.floor(tick + 1e-4) : tick; if (fired[OWN] !== undefined) fired[OWN]++;
      if (FIRETRACE && s.tick >= FIRETRACE[0] && s.tick <= FIRETRACE[1]) console.error("fire", s.tick, tick, "d" + (depth || 0), t.kind, t.o ? t.o.id : "", t.x, t.y !== undefined ? t.y : "", "g" + t.group, "in", t.groups.join("."), "p", s.x.toFixed(0), s.y.toFixed(0));
      if (t.target !== undefined) { cow("tgt"); s.tgt[key] = targetDelta(w, s, t); }
      // GDLM_ROOMS: a touch trigger that fires LISTENS from then on, whatever happens to its groups after (GJEffectManager keeps a
      // TouchToggleAction until a stop trigger on one of the trigger's groups ends it); every listener acts on a press, oldest first
      // (glungus_rooms.md #13: the fishing catch fires the miss listener too, and the catch, registered later, has the last word)
      if (t.kind === "scam" && t.cam) s.camT = { c: { ...t.cam, x: s.x }, base: lastBy((w.base || w).staticCams || [], s.x) };
      if (ROOMS && t.kind === "touchreg") s.tlis = (s.tlis || []).filter(k => k !== t.k).concat([t.k]);
      if (ROOMS && t.kind === "stop" && s.tlis && t.smode !== 1 && t.smode !== 2) s.tlis = s.tlis.filter(k => !T.list[k].groups.includes(t.group));
      if (STOPWAIT && t.kind === "stop" && (!t.smode || PAUSEWAIT && t.smode === 1 && !T.list.some(u => u.kind === "stop" && u.smode === 2 && u.group === t.group)) && s.pend) s.pend = s.pend.filter(q => !(q[3] >= 0 && (q[0] > tick || t.smode === 1 && q[0] === tick) && T.list[q[3]].groups.includes(t.group)));
      let mine = null;   // each record is copied once a stop trigger, not once a firing it stops (Project Muse 31912642 stops thousands at once: 7 minutes for one run, 7 seconds with this)
      const cow1 = name => { if (!mine) mine = []; if (!mine.includes(name)) { mine.push(name); cow(name); } };
      if (t.kind === "stop") for (const u of T.list) if (u.groups.includes(t.group)) for (const uk of keysOf(s, u)) {
        if (fired[uk] === undefined || fired[uk] > tick) continue;
        if (t.smode === 1) { if (!(s.paused && s.paused[uk] !== undefined)) { cow1("paused"); s.paused[uk] = tick; } }
        else if (t.smode === 2) { if (s.paused && s.paused[uk] !== undefined) { cow1("psum"); s.psum[uk] = (s.psum[uk] || 0) + tick - s.paused[uk]; cow1("paused"); delete s.paused[uk]; } }
        else if (!s.stopped || s.stopped[uk] === undefined) { cow1("stopped"); s.stopped[uk] = tick; }
      }
      // a toggle acts at once in GD: a trigger it switches off later in the same spawn chain does not fire (GLUNGUS hub)
      if (TOGORDER && t.kind === "toggle" && key === t.k && tick <= s.tick) (togs || (togs = [])).push(t);
      if (t.kind === "toggle" && (SPAWNORD || ROOMS) && tick <= s.tick) { cow("off"); s.off[t.group] = !t.on; }
      if (t.kind === "pickup") { cow("it"); s.it[t.item] = t.override ? t.count : (s.it[t.item] || 0) + t.count; }
      if (t.kind === "reverse") s.dir = -(s.dir || 1);
      if (t.kind === "seq") { const i = (s.seqI && s.seqI[t.k]) || 0;
        if (i < t.seq.length) { s.seqI = Object.assign({}, s.seqI); s.seqI[t.k] = i + 1; for (const u of T.byGroup.get(t.seq[i]) || []) fire(u, tick, (depth || 0) + 1); } }
      if (t.kind === "count" && !(s.cnt && s.cnt.includes(t.k))) s.cnt = (s.cnt || []).concat([t.k]);
      if (t.kind === "icount") {
        const v = (s.it && s.it[t.item]) || 0;
        if (t.cmp === 1 ? v > t.count : t.cmp === 2 ? v < t.count : v === t.count) { cow("off"); s.off[t.group] = !t.on; }
      }
      // 441 "spawn ordered" (GD 2.2): the group's triggers act in x order (then y), not the file's (GLUNGUS run 11's hub room)
      // 441 "spawn ordered" with GDLM_ROOMS: GJBaseGameLayer::spawnObjectsInOrder (2.2081 decompile) -- each trigger of the
      // group waits (its x - the first one's x) / 311.580109 s after the spawn, as if passed at 1x speed (GLUNGUS's rooms
      // are scripted this way: the room's whole minigame and its exit live in one ordered spawn)
      // GDLM_ROOMS: spawning a group that is switched off does nothing (GJBaseGameLayer::spawnGroup; glungus_rooms.md #15)
      if (t.kind === "spawn" && !(ROOMS && s.off && s.off[t.group])) { let us = T.byGroup.get(t.group) || [];
        if (t.ordered) { if (!t.ord) t.ord = us.slice().sort((a, b) => a.x - b.x || b.y - a.y); us = t.ord; }
        const x0 = t.ordered && us.length ? us[0].x : 0;
        const from = SENDER; SENDER = t.k;
        for (const u of us) fire(u, tick + t.delay + (t.ordered && (SPAWNDELAY || ROOMS) ? (SPAWNDELAY ? (u.x - x0) / 311.580109 * C.TPS : Math.round((u.x - x0) / 311.580109 * C.TPS)) : 0), (depth || 0) + 1);
        SENDER = from; }
      if (t.kind === "iedit" && (t.tm || 1) === 1 && t.tid > 0) {
        const val = (m, id) => m === 1 ? ((s.it && s.it[id]) || 0) : m === 4 ? tick / C.TPS : m === 5 ? +(ENV.GDLM_ATTEMPT || 2) : 0;
        const op = (a, b, o) => o === 1 ? a + b : o === 2 ? a - b : o === 3 ? a * b : o === 4 ? (b === 0 ? 0 : a / b) : 0;
        const rd = (v, r) => r === 1 ? Math.round(v) : r === 2 ? Math.floor(v) : r === 3 ? Math.ceil(v) : v;
        const u1 = !!t.m1 && (t.item > 0 || t.m1 === 3 || t.m1 === 4), u2 = !!t.m2 && (t.item2 > 0 || t.m2 === 3 || t.m2 === 4);
        let base = val(t.m1, t.item); if (u1 && u2) base = op(base, val(t.m2, t.item2), t.r2 > 0 ? t.r2 : 1);
        let v = u1 || u2 ? op(base, t.mod1, t.r3 > 2 ? t.r3 : 3) : t.mod1;
        v = rd(v, t.rd1); if (t.r1) v = op((s.it && s.it[t.tid]) || 0, v, t.r1); v = rd(v, t.rd2);
        cow("it"); s.it[t.tid] = Math.trunc(v);
      }
      if (t.kind === "icmp") {
        const val = (m, id) => m === 1 ? ((s.it && s.it[id]) || 0) : m === 4 ? tick / C.TPS : m === 5 ? +(ENV.GDLM_ATTEMPT || 2) : 0;
        const op = (a, b, o) => o === 1 ? a + b : o === 2 ? a - b : o === 3 ? a * b : o === 4 ? (b === 0 ? 0 : a / b) : 0;
        const rd = (v, r) => r === 1 ? Math.round(v) : r === 2 ? Math.floor(v) : r === 3 ? Math.ceil(v) : v;
        let lhs = rd(op(val(Math.max(1, t.m1), t.item), t.mod1, t.r1 > 0 ? t.r1 : 3), t.rd1);
        let rhs = t.m2 && (t.item2 > 0 || t.m2 === 3 || t.m2 === 4) ? op(val(t.m2, t.item2), t.mod2, t.r2 > 0 ? t.r2 : 3) : t.mod2;
        rhs = rd(rhs, t.rd2);
        const d = lhs - rhs, e = t.tol, ok = t.r3 === 1 ? d + e > 0 : t.r3 === 2 ? d + e >= 0 : t.r3 === 3 ? d - e < 0 : t.r3 === 4 ? d - e <= 0 : t.r3 === 5 ? Math.abs(d) > e : Math.abs(d) <= e;
        const g = ok ? t.sg1 : t.sg2;
        if (g) for (const u of T.byGroup.get(g) || []) fire(u, tick, (depth || 0) + 1);
      }
      if (t.kind === "end" && !s.dead) s.done = true;
      // "controls on" with the button down counts as a new press though they were never off: a swing turns over (Rever Au Fond 108855943 in GD, 2027-01-01, 6503: the trigger at x 9825, held since 6459).
      // Swing only, other modes UNMEASURED. GDLM_CTLAGAIN=0 = nothing happens
      if (CTLAGAIN && t.kind === "options" && t.ctl < 0 && !s.noCtl && s.mode === "swing" && s.wasHeld) s.swingPend = true;
      if (t.kind === "options") { if (t.ctl || !CTL2) s.noCtl = t.ctl > 0; if (t.ctl2 && CTL2) s.noCtl2 = t.ctl2 > 0; if (t.unl) s.unl = t.unl > 0; }
      if (t.kind === "warp") { s.wcM = t.mod; s.wcX = worldXY(s)[0]; }
      if (t.kind === "gravmod") { if (!t.p2only) s.gmod = t.gmod; if (!t.p1only) s.gm2 = t.gmod; }
      if (t.kind === "tp") {
        const B = w.base || w;
        if (!B.tpTargets) { B.tpTargets = new Map(); for (const o of B.objects) for (const q of groupsOf(o)) if (!B.tpTargets.has(q) && o.id !== 2902) B.tpTargets.set(q, o); }
        const tg = B.tpTargets.get(t.group);
        if (tg) { const [ox, oy, seat] = rideAt(w, s, tg), [tu, tv] = s.hd ? toF(s.hd, ox, oy) : [ox, oy];
          const px0 = s.x, py0 = s.y; s.x = tu; s.y = tv; tpIgnore(s, t.o, px0, py0); s.grounded = false; s.onSlope = false; s.act = "teleport trigger"; if (TRIGBAND && isFinite(s.ceilY) && !s.hd && !s.p2 && TPBAND && !tpInBand(s)) { s.tpOut = true; s.tpAt = s.tick; } s.tpd = (s.tpd || 0) + 1; teleportOptions(s, t.o, false, seat && T.seats ? { id: tg.id, flipX: tg.flipX, rot: (tg.rot || 0) + seat } : tg);   // a seat throws the way it is turned (SEATTURN)
          // GDLM_ROOMS: player 1 teleported out of the dual band leaves it (player 2 keeps it: lib/dual.js setBand)
          if (ROOMS && s.dualBand && (tv < s.floorY - 60 || tv > s.ceilY + 60)) { s.floorY = 0; s.ceilY = Infinity; s.split = true; }
          if (ENV.GDLM_TPTRACE) console.error("tp", tick, "from", t.o.x, t.o.y, "to group", t.group, "->", +tu.toFixed(1), +tv.toFixed(1), "depth", depth || 0); }
      }
      if (t.kind === "ring") { if (!t.spawnOnly) { cow("off"); s.off[t.group] = !t.on; }
        if (t.on || t.spawnOnly) for (const u of T.byGroup.get(t.group) || []) fire(u, tick, (depth || 0) + 1); }
      if ((t.kind === "event" || t.kind === "coll") && !(s.lis && s.lis.includes(t.k))) s.lis = (s.lis || []).concat([t.k]);
      if (t.kind === "arandom") {
        const tot = t.picks.reduce((a, q) => a + q[1], 0);
        const sure = RANDSURE && t.picks.find(q => q[1] >= 0.9 * tot);
        if (tot > 0) { const target = Math.round(randPick((w.base || w).rseed || 0, t.i, key === t.k ? 0 : +String(key).split(".")[1]) * tot); let acc = 0, g = sure ? sure[0] : 0;
          if (!sure) for (const [pg, c] of t.picks) { acc += c; if (target <= acc) { g = pg; break; } }
          for (const u of T.byGroup.get(g) || []) fire(u, tick, (depth || 0) + 1); }
      }
      if (t.kind === "random") {
        const n = key === t.k ? 0 : +String(key).split(".")[1];
        const g = randPick((w.base || w).rseed || 0, t.i, n) * 100 < t.chance ? t.group : t.groupB;
        for (const u of T.byGroup.get(g) || []) fire(u, tick, (depth || 0) + 1);
      }
    };
    // repeats whose tick has come
    const pe = SPAWNCARRY ? s.tick + 0.9999 : s.tick;   // a wait of 34.66 ticks is over on the 34th, the .66 counts on in what it spawns
    const waited = () => { if (!(s.pend && s.pend.length && s.pend.some(p => p[0] < pe || p[0] === s.tick))) return;
      const due = s.pend.filter(p => p[0] < pe || p[0] === s.tick).sort((a, b) => a[0] - b[0]);
      s.pend = s.pend.filter(p => !(p[0] < pe || p[0] === s.tick));
      for (const d of due) fire(T.list[d[1]], d[4] ? d[0] : SPAWNCARRY ? Math.max(d[0], s.tick) : s.tick, d[2] || 0);
    };
    rideWalk(w, s);
    if (!WAITLAST) waited();
    const Q = (w.base || w).trig.queue;
    if (Q) walkQueue(Q, T, s, fire, offT);
    else while ((s.tp || 0) < T.byX.length && T.byX[s.tp || 0].x <= (DUAL_API.trigX ?? s.x)) { const t = T.byX[s.tp || 0]; if (!offT(t)) fire(t, s.tick); s.tp = (s.tp || 0) + 1; }
    if (T.touch.length) {
      const k = halfOf(s);
      for (const t of T.touch) if (t.kind !== "reverse" && (!s.fired || s.fired[t.k] === undefined) && !offT(t) && ((t.mv ? touchMoved(w, t, s, k) : touchMet(t, s, k) || s.bumpY !== undefined && touchMet(t, { x: s.x, y: s.bumpY, mode: s.mode, rot: s.rot }, k) ) || touchP2(w, s, t, touchMet))) fire(t, s.tick);
      if (s.bumpY !== undefined) s.bumpY = undefined;
      // GDLM_ROOMS: a reverse trigger (1917) turns the player each time the player's box comes to touch it (a rising edge, so
      // it fires again only after the player has left it). GLUNGUS's rooms stand thin ones (x scale 0.24-0.39) on each side of
      // the spot, 31 apart: the player turns at each and stays put (GD: x 16995.00 / 16996.05 in the hockey room, every tick)
      if (ROOMS) { if (T.revs === undefined) T.revs = T.touch.filter(t => t.kind === "reverse");
        for (const t of T.revs) { const inside = !offT(t) && Math.abs(t.x - s.x) < t.hw + k && Math.abs(t.y - s.y) < t.hh + k, was = !!(s.rin && s.rin[t.k]);
          if (inside !== was) { s.rin = Object.assign({}, s.rin); s.rin[t.k] = inside; if (inside) fire(t, s.tick); } }
        // a touch-activated rotate gameplay (2900, 11 = 1; the x-walk queue leaves them out): GLUNGUS's Chapter 2 starts with
        // one (166 down, 167 right) on the teleport landing after the rooms, where the reverse walls left the player going
        // either way. GUESS (unchecked in GD; the decompile has no body for PlayerObject::rotateGameplay): it turns the frame
        // and sets the travel to its own direction, so a reverse from before is gone (s.dir = 1; the frame carries it)
        if (T.queue && T.queue.rots) for (const r of T.queue.rots) if (r.touch && !(s.rin && s.rin["r" + r.i]) &&
            Math.abs(r.x - s.x) < 15 + k && Math.abs(r.y - s.y) < 15 + k) {
          s.rin = Object.assign({}, s.rin); s.rin["r" + r.i] = true;
          if ((s.hd || 0) !== r.hd) rotateGameplay(s, r); s.dir = 1; } }
    }
    if (T.states) stateBlocks(w, s, T, fire);
    if (WAITLAST) waited();
    // GDLM_ROOMS (glungus_rooms.md #8, #9): touch triggers see player 1's and player 2's buttons apart (198 = 1 / 2; none =
    // both) whatever the controls lock, and an activation also spawns the group (toggleGroupTriggered); count triggers
    // (1611) act when their item reaches the count
    const actG = (g, on) => { s.off = Object.assign({}, s.off); s.off[g] = !on;
      if (on) for (const u of T.byGroup.get(g) || []) fire(u, s.tick, 1); };
    if (ROOMS && inp && s.tlis) {
      const chans = [[!!inp.press, !!s.tHeld && !inp.held, 1], [!!inp.p2press, !!s.tHeld2 && !inp.p2held, 2]];
      s.tHeld = !!inp.held; s.tHeld2 = !!inp.p2held;
      for (const [down, up, who] of chans) if (down || up) for (const k of s.tlis) { const t = T.list[k];
        if (up && !t.hold) continue;
        if ((t.p1only && who !== 1) || (t.p2only && who !== 2)) continue;
        const was = !(s.off && s.off[t.group]);
        let on = t.hold ? (t.tmode === 1 ? down : t.tmode === 2 ? !down : !was) : (t.tmode === 1 ? true : t.tmode === 2 ? false : !was);
        actG(t.group, on);
      }
    }
    if (COUNTTRIG && s.cnt && s.it) for (const k of s.cnt) { const t = T.list[k];
      if ((s.it[t.item] || 0) === t.count && !(s.cntDone && s.cntDone[k])) { s.cntDone = Object.assign({}, s.cntDone); s.cntDone[k] = true; actG(t.group, t.on); } }
    // listeners: a press / release event or a collision starting (ending) spawns their group (STORYFIGHT.md)
    if (T.listen && s.lis) {
      const spawnG = (g, why) => { s.slog = (s.slog || []).concat([[s.tick, g, why]]);
        for (const u of T.byGroup.get(g) || []) fire(u, s.tick, 1); };
      const heard = T.evMore ? eventsOf(w, s) : null;
      for (const k of s.lis) {
        const t = T.list[k];
        if (offT(t)) continue;
        if (t.kind === "event") {
          const ev = inp ? (inp.press ? 69 : (!inp.held && s.wasHeld) ? 70 : 0) : 0;
          if (ev && t.events.has(ev) || heard && heard.some(e => t.events.has(e))) spawnG(t.group, "event");
        } else {
          const now = collNow(w, s, t), was = !!(s.cin && s.cin[k]);
          if (now !== was) { s.cin = Object.assign({}, s.cin); s.cin[k] = now;
            if (now !== t.cexit) { if (ROOMS) { s.slog = (s.slog || []).concat([[s.tick, t.group, "coll"]]); actG(t.group, t.act); } else spawnG(t.group, "coll"); } }
        }
      }
    }
    if (inp) s.wasHeld = !!inp.held;
    if (fired) s.fired = fired;
    // lock-to-player moves: where the player was when it started, and when its time ran out. A lock to his y gives the group his last step
    // from its first tick on (Portal #3 93878047 in GD, 2026-12-28, 9792: a block he rides at 0.847 a tick does 1.695 then), and when it is
    // stopped the step of that tick is not given any more (8081: 0.434). A block that sets him 4 higher as it starts (6982) is no step of his. GDLM_LOCKSTEP=0 = from where he is as it starts
    if (s.fired && T.lock) for (const t of locksOf(T, s)) {
      const f = s.fired[t.k];
      if (f === undefined || f > s.tick) continue;
      const L = s.lockAt && s.lockAt[t.k];
      const over = lockAge(s, f) >= (t.lockDur !== undefined ? t.lockDur : t.dur) || (s.stopped && s.stopped[t.k] !== undefined) || lockHeld(s, t);
      if (L && L.held && !over) lockOn(s, t, L);
      else if (!L || (over && L.length < 4)) {
        s.lockAt = Object.assign({}, s.lockAt);
        const xm = t.lockCX ? camMidX(w, s) : lockX0(s, t) + (ORBSTOP && L && t.lockX && s.stopped && s.stopped[t.k] === s.tick - 1 ? lockBack(s) : 0), cm = t.lockC ? camMid(w, s) : s.y, y1 = t.lockC ? cm : LOCKSTEP && t.lockY && s.prev && Math.abs(s.y - s.prev[1]) < 3.4 ? s.prev[1] : s.y;
        s.lockAt[t.k] = L ? [L[0], L[1], xm, y1] : (over ? [xm, cm, xm, cm] : [xm, y1]);
        if (lockHeld(s, t)) s.lockAt[t.k].held = true;
      }
    }
    // follow player y: the group's y offset, stepped toward the player's (delayed) y every tick it runs
    if (T.pf) {
      if (T.pfHist) { s.yh = (s.yh || []).concat([s.y]); if (s.yh.length > T.pfHist + 1) s.yh = s.yh.slice(-T.pfHist - 1); }
      if (s.fired) for (const t of T.pf) for (const k of keysOf(s, t)) {
        const f = s.fired[k];
        if (f === undefined || f > s.tick || s.tick - f >= t.dur || (s.stopped && s.stopped[k] !== undefined)) continue;
        const B = w.base || w; if (!B.pfY) B.pfY = new Map();
        if (!B.pfY.has(t.group)) { const o = B.objects.find(q => groupsOf(q).includes(t.group)); B.pfY.set(t.group, o ? o.y : null); }
        const y0 = B.pfY.get(t.group); if (y0 === null) continue;
        const dy0 = (s.pf && s.pf[k]) || 0, back = Math.ceil(t.pdly * C.TPS);
        const py = back && s.yh ? s.yh[Math.max(0, s.yh.length - 1 - back)] : s.y;
        let d = Math.min(1, Math.max(0, 0.25 * t.pspd)) * (py + t.poff - (y0 + dy0));
        if (t.pmax > 0) d = Math.max(-0.25 * t.pmax, Math.min(0.25 * t.pmax, d));
        if (d) { s.pf = Object.assign({}, s.pf); s.pf[k] = dy0 + d; }
        if (d || s.pfD && s.pfD[k]) { s.pfD = Object.assign({}, s.pfD); if (d || s.pfD[k][0]) s.pfD[k] = [d, s.pfD[k] ? s.pfD[k][0] : 0]; else delete s.pfD[k]; }
      }
    }
    // advanced follow in its stepped forms (see the 3016 parse): each running one moves its group's offset by a velocity
    if (T.afS) {
      if (T.afHist) { s.ph = (s.ph || []).concat([[s.x, s.y]]); if (s.ph.length > T.afHist + 1) s.ph = s.ph.slice(-T.afHist - 1); }
      if (s.fired) for (const t of T.afS) for (const k of keysOf(s, t)) {
        const f = s.fired[k];
        if (f === undefined || f >= s.tick || (s.stopped && s.stopped[k] !== undefined)) continue;
        stepAfollow(w, s, t, k);
      }
    }
    if (SCALESTEP && s.fired) stepScales(w, s, T);
    // follows: where the followed group was when it started, and when its time ran out
    if (s.fired && T.follow) for (const t of T.follow) for (const k of keysOf(s, t)) {
      const f = s.fired[k];
      if (f === undefined || f > s.tick) continue;
      const F = s.fol && s.fol[k];
      const over = lockAge(s, f) >= (t.lockDur !== undefined ? t.lockDur : t.dur) || (s.stopped && s.stopped[k] !== undefined);
      if (!F || (over && F.length < 4)) {
        const cur = leadOff(w, s, t.fgroup);
        cow("fol"); s.fol[k] = F ? [F[0], F[1], cur[0], cur[1]] : (over ? [cur[0], cur[1], cur[0], cur[1]] : [cur[0], cur[1]]);
      }
    }
    // toggles act when their tick comes (a spawned one may wait for a delay); a level with no toggle skips the walk
    // over every fired trigger (a decorated level fires hundreds: it was ~10% of a window measure)
    // Only the toggles are looked at (2026-11-29, PERF.md: walking every fired key each tick was ~45% of a decorated
    // level's make). For-in visits integer keys in ascending order, the toggles' list order, so the result is the same;
    // a toggle fired again (key "k.n") keeps the old full walk, whose order also covers those keys.
    if (T.hasToggle === undefined) { T.toggles = T.list.filter(t => t.kind === "toggle" && (t.live || !(w.base || w).playOnly)); T.hasToggle = T.toggles.length > 0; }
    const act = (k, t) => { if (s.fired[k] <= s.tick && !(s.offDone && s.offDone[k])) {
        s.off = Object.assign({}, s.off); s.off[t.group] = !t.on;
        s.offDone = Object.assign({}, s.offDone); s.offDone[k] = true; } };
    // two toggles of one group fired in the same tick: the one fired last has the last word, not the one later in the level's list (Society 127323087: an x
    // trigger switches the start teleport off, then the attempt check's spawned one on). GDLM_TOGORDER=0 = by the list
    if (togs && togs.length > 1 && s.fired && T.hasToggle) for (const t of togs) act(t.k, t);
    if (s.fired && T.hasToggle && T.listen) {
      // a level with listeners fires toggles hundreds of times (every press toggles the laser on and off): each toggle's
      // firings are applied in order from s.tnext (the first one not applied yet), so a tick costs the toggles, not every
      // firing so far; the due ones of all toggles in the order they fired
      let due = null, tn = null;
      for (const t of T.toggles) {
        const n = (s.nfire && s.nfire[t.k]) || 0; let i = (s.tnext && s.tnext[t.k]) || 0;
        for (; i <= n; i++) { const key = i ? t.k + "." + i : t.k, f = s.fired[key];
          if (f === undefined || f > s.tick) break;
          if (!(i === 0 && s.offDone && s.offDone[key])) (due || (due = [])).push([f, t.k, i, t]); }
        if (i !== ((s.tnext && s.tnext[t.k]) || 0)) { if (!tn) tn = Object.assign({}, s.tnext); tn[t.k] = i; }
      }
      if (tn) s.tnext = tn;
      if (due) { due.sort((p, q) => p[0] - q[0] || p[1] - q[1] || p[2] - q[2]); s.off = Object.assign({}, s.off);
        for (const [, k, i, t] of due) { s.off[t.group] = !t.on; if (i === 0) { s.offDone = Object.assign({}, s.offDone); s.offDone[k] = true; } } }
    } else if (s.fired && T.hasToggle) {
      if (s.nfire && T.toggles.some(t => s.nfire[t.k])) { for (const k in firedAll(s.fired)) { const t = trigOf(w, k); if (t.kind === "toggle") act(k, t); } }
      else for (const t of T.toggles) if (s.fired[t.k] !== undefined) act(t.k, t);
    }
    // touch triggers (1595, see readTriggers): the fired ones act on this tick's press / release
    if (T.hasTouch === undefined) { T.touches = T.list.filter(t => t.kind === "touchreg" && (TOUCHP2 || !t.p2only)); T.hasTouch = T.touches.length > 0; }
    // player 2's step carries his button as the first one's: his press has been counted in player 1's step (own2) already. Counted twice, a trigger that flips its group flipped it off
    // and back on: Project Muse 31912642's hold notes, which are player 2's, could not be held. GDLM_TOUCHONCE=0 = in both steps
    if (T.hasTouch && s.fired && inp && !ROOMS && !(TOUCHONCE && inp.of2)) {
      // player 2's own button (own2) counts too, unless the trigger names one player (198): GRIEF 149992717, 33830-33906, a counter that switches a hidden spike on
      // at the sixth press, any player's (GD died of it at 33943; player 1 alone pressed five times). GDLM_TOUCHP2=0 = player 1's button only
      const rel1 = !!s.tHeld && !inp.held, two = TOUCHP2 && !!inp.own2, rel2 = two && !!s.tHeld2 && !inp.p2held; s.tHeld = !!inp.held; if (two) s.tHeld2 = !!inp.p2held; if (inp.press) s.tPrT = s.tick; if (two && inp.p2press) s.tPrT2 = s.tick;
      for (let c = 1; c < (two ? 3 : 2); c++) { const rel = c === 1 ? rel1 : rel2; if ((c === 1 ? inp.press : inp.p2press) || rel) for (const t of T.touches) {
        if ((c === 1 ? t.p2only : t.p1only && TOUCHP2) || s.fired[t.k] === undefined || s.fired[t.k] > s.tick || (rel && (!t.hold || unseen(s, t, c))) || TOUCHSTOP && s.stopped && s.stopped[t.k] <= s.tick) continue;
        const was = !!(s.off && s.off[t.group]);
        let off = t.tmode === 1 ? false : t.tmode === 2 ? true : !was;
        if (rel) off = t.tmode === 0 ? !was : !off;
        if (off !== was) { s.off = Object.assign({}, s.off); s.off[t.group] = off; }
        // switching its group ON (in hold mode also on the release) sets off the spawn triggers in it as well, as GLUNGUS's rooms showed (actG above):
        // Thinking Space II 119544028 counts taps so, six of them take three saws out of a doorway (block 415). GDLM_PRESSSPAWN=0 = the group is only switched
        if (PRESSSPAWN && !off && s.fired[t.k] < s.tick) { for (const u of T.byGroup.get(t.group) || []) if (u.spawned) fire(u, s.tick, 1); if (fired) s.fired = fired;
          // ... and a switch (1049) among them works in this very tick, before the player meets anything: Gauntlet of Water #3 81764520 in GD, 15652, a gravity portal the press puts there, met 1.2
          // units before the ship is past it. It is applied again with the next tick's, to the same end. GDLM_PRESSNOW=0 = a tick later
          if (PRESSNOW) for (const u of T.byGroup.get(t.group) || []) if (u.spawned && u.kind === "toggle" && s.fired[u.k] === s.tick) { s.off = Object.assign({}, s.off); s.off[u.group] = !u.on; } }
      } }
    }
  }
  // a hold-mode touch trigger acts on a release only if it saw the press: one fired while the button is already down lets that release go by (Project Muse 31912642 in GD, 2026-12-30: pressed
  // at 9015, the note's trigger met at 9052, let go at 9095; its piece stayed on, -1000 points, and the spikes with it, dead at 9097). ONE play; a release that acts a tick later would
  // explain it too. GDLM_PRESSSEEN=0 = every release
  const PRESSSEEN = ENV.GDLM_PRESSSEEN !== "0", unseen = (s, t, c) => PRESSSEEN && !((c === 1 ? s.tPrT : s.tPrT2) >= s.fired[t.k]);
  // collision blocks (1816) with block id 80, where they are now: [x0, x1, y0, y1] (30 x scale; toggled-off ones left out)
  function cBoxes(w, s, id) {
    const b = w.base || w;
    if (!b.cblk) { b.cblk = new Map(); for (const o of b.objects) if (o.id === 1816) {
      const p = o.props || {}, sc = +p["32"] || 1, k = +p["80"] || 0;
      const e = { o, groups: groupsOf(o), hw: 15 * (p["128"] !== undefined ? +p["128"] : sc), hh: 15 * (p["129"] !== undefined ? +p["129"] : sc) };
      e.rots = b.trig.list.filter(t => (t.kind === "rotate" || t.kind === "scale") && e.groups.includes(t.group)); if (!e.rots.length) e.rots = null;
      if (!b.cblk.has(k)) b.cblk.set(k, []); b.cblk.get(k).push(e); } }
    const out = [], cache = poseCache(b, s);
    for (const e of b.cblk.get(id) || []) {
      if (s.off && e.groups.some(g => s.off[g])) continue;
      const [x, y] = poseOf(b, s, e.o, e.groups, e.rots, cache);
      out.push([x - e.hw, x + e.hw, y - e.hh, y + e.hh]);
    }
    return out;
  }
  // THE OTHER EVENTS of an event trigger (3604, key 430; the numbers are GD's GJGameEvent), read from what the last tick did, so they act a tick after it: an orb taken (8 and its own
  // number), a pad (9), a portal, gravity turned over / back (10 / 11), a jump (12 cube, 13 robot, 15 UFO, 19 ball, 20 swing, 18 spider), a dash begun / ended (23 / 24), a landing by its
  // speed (2 to 5) and falling faster than 2, 7, 14 (76 to 78). How it was found: Treasure #3 116662608, a cube walled in beside a black orb whose event (39) opens the wall. From
  // the 2.2081 decompile (PlayerObject, GJBaseGameLayer::gameEventTriggered); UNMEASURED in GD. Not modelled: orbs only touched (7), material, coins, checkpoints. GDLM_EVENTS=0 = 69 and 70 only
  const EVOBJ = { 36: [8, 34], 141: [8, 35], 1333: [8, 36], 84: [8, 37], 1022: [8, 38], 1330: [8, 39], 1594: [8, 40], 1704: [8, 41], 1751: [8, 42], 3004: [8, 43], 3027: [8, 44],
    35: [9, 45], 140: [9, 46], 1332: [9, 47], 67: [9, 48], 3005: [9, 49], 12: [26], 13: [27], 47: [28], 111: [29], 660: [30], 745: [31], 1331: [32], 1933: [33],
    11: [50], 10: [51], 2926: [52], 45: [53], 46: [54], 99: [55], 101: [56], 286: [57], 287: [58], 747: [59], 2064: [59], 2902: [59] };
  // ... and player 2's gravity turned counts as well (Spider #3 133405788 in GD, run18ab, 10605-10606: he meets the portal, the seat over his head goes under his feet the tick after, and player 1 meets
  // no portal before that). His other events: not in. GDLM_EVENTP2=0 = player 1's only
  const EVENTP2 = ENV.GDLM_EVENTP2 !== "0";
  function eventsOf(w, s) {
    const p = s.evP, out = [], obj = (s.hd ? w.base || w : w).objects, vy = s.vy * s.grav, q = EVENTP2 && DUAL_API.trigX == null && DUAL_API.p2xy ? DUAL_API.p2xy[2] : null;
    s.evP = { u: s.used.slice(), g: s.grav, d: !!s.dashing, gr: !!s.grounded, vy, g2: q ? q.grav : 0 };
    if (!p) return null;
    for (const i of s.used) if (!p.u.includes(i) && obj[i] && EVOBJ[obj[i].id]) out.push(...EVOBJ[obj[i].id]);
    if (p.g !== s.grav) out.push(s.grav < 0 ? 10 : 11);
    if (q && p.g2 && p.g2 !== q.grav) out.push(q.grav < 0 ? 10 : 11);
    if (p.d !== !!s.dashing) out.push(s.dashing ? 23 : 24);
    const a = s.evA; if (a === "jump") out.push(s.mode === "robot" ? 13 : 12); else if (a === "flap") out.push(15); else if (a === "tap") out.push(19); else if (a === "teleport") out.push(18); else if (a === "swing") out.push(20);
    if (s.grounded && !p.gr && s.mode !== "wave" && p.vy < -1) out.push(p.vy < -14 ? 5 : p.vy < -8 ? 4 : p.vy < -4 ? 3 : 2);
    if (!s.grounded) for (const [v, e] of [[-2, 76], [-7, 77], [-14, 78]]) if (vy < v && p.vy >= v) out.push(e);
    return out.length ? out : null;
  }
  // which state blocks he is in; the ones he came into or left this tick spawn their groups
  function stateBlocks(w, s, T, fire) {
    const k = halfOf(s); let cache = null;
    for (const e of T.states) { const was = !!(s.stIn && s.stIn[e.i]);
      if (!was && !e.groups.length && Math.abs(e.o.x - s.x) > e.hw + k) continue;
      let x = e.o.x, y = e.o.y; if (e.groups.length) { const P = poseOf(w, s, e.o, e.groups, e.rots, cache || (cache = poseCache(w, s))); x = P[0]; y = P[1]; }
      const now = !(s.off && e.groups.some(g => s.off[g])) && Math.abs(x - s.x) <= e.hw + k + 1e-6 && Math.abs(y - s.y) <= e.hh + k + 1e-6;
      if (now === was) continue; s.stIn = { ...s.stIn, [e.i]: now };
      const g = now ? e.on : e.out; if (g) for (const u of T.byGroup.get(g) || []) fire(u, s.tick, 1); }
  }
  function collNow(w, s, t) {
    const B = cBoxes(w, s, t.cb);
    if (!B.length) return false;
    let A;
    if (t.cp1) { const k = halfOf(s); A = [[s.x - k, s.x + k, s.y - k, s.y + k]]; } else A = cBoxes(w, s, t.ca);
    for (const a of A) for (const c of B) if (a[0] < c[1] && c[0] < a[1] && a[2] < c[3] && c[2] < a[3]) return true;
    return false;
  }
  // how far through its action a firing (key k) is (null: not started); a stop freezes it, a pause holds it
  // until a resume (the time paused does not count)
  // the turn a newer rotate trigger ends has made its last step the tick BEFORE the newer one starts (Fantasy #4 89465157 in GD, 2026-12-29, 5656: a tile 0.131 lower, 0.252 degrees = one
  // tick of the older turn; 91446593, 1644-1686: 2.2 degrees, one tick of an eased one). GDLM_ROTCUT=0 = it still turns on the tick the newer one starts
  const ROTCUT = ENV.GDLM_ROTCUT !== "0" ? 1 : 0;
  function progress(s, t, k) {
    if (k === undefined) k = t.k;
    const f = s.fired && s.fired[k];
    if (f === undefined || f > s.tick) return null;
    let now = s.tick;
    if (s.stopped && s.stopped[k] !== undefined) now = Math.min(now, s.stopped[k]);
    if (s.paused && s.paused[k] !== undefined) now = Math.min(now, s.paused[k]);
    if (t.riv) for (const u of t.riv) for (const q of keysOf(s, u)) { const v = s.fired[q]; if (v > f && v - ROTCUT < now) now = v - ROTCUT; }   // ROTNEW
    // under a time warp a trigger's clock runs at the warp too (GDLM 82: a 1 s move took 2 s at 0.5; PHYSICS.md)
    const el = (s.wseg ? wclk(s, now) - wclk(s, f) : now - f) - ((s.psum && s.psum[k]) || 0) - (t.lag || 0);
    if (el < 0) return 0;
    return t.dur > 0 ? ease(t.ease, t.rate, el / t.dur) : 1;
  }
  // ... and a lock to the player lasts its time by that clock: at half speed a 10 s one goes on for 20 (Haunted Gauntlet #2 110398067 in GD, 2027-01-01, 22916-25896: player 2's carriage under a 0.5
  // warp rides on, without a break, past the 2400 ticks to the stop trigger; at full speed our lab's 10 s locks last 2400, locklab). GDLM_WARPLOCK=0 = in ticks
  const WARPLOCK = ENV.GDLM_WARPLOCK !== "0", lockAge = (s, f) => WARPLOCK && s.wseg ? wclk(s, s.tick) - wclk(s, f) : s.tick - f;
  // the warped clock at tick t: segments [tick, clock, warp] start where the warp changes (s.wseg, only in warp levels)
  function wclk(s, t) {
    const W = s.wseg; let i = W.length - 1;
    while (i > 0 && W[i][0] > t) i--;
    return W[i][1] + (t - W[i][0]) * (t >= W[i][0] ? W[i][2] : 1);
  }
  // where a group is now: the sum of the moves (and follows) on it that have started
  // the move / follow triggers on each group, per trigger list: groupOffset walked every fired key (hundreds in a dressed
  // level: colours, effects, moments) for every group on every step -- 55% of a judge report's time (PERF.md 2026-11-30).
  // A group none of whose triggers can fire twice (no t.multi) only ever has integer keys, which an object lists in
  // ascending order, so walking its own triggers in ascending order adds the moves up in the same order as before.
  const GMOVES = new WeakMap(); let LOCKDX = 0; const LOCKSTEP = ENV.GDLM_LOCKSTEP !== "0";
  // a lock to his x gives the group his LAST step too, as one to his y: the same while his speed is the same, a step apart where it changes (Haunted Gauntlet #2 110398067 in GD, 2027-01-01, the carriage's logged
  // places: at the 0.5 time warp, 22946, it goes one more full step, 0.523 ahead from there on, and stops there, 25896). GDLM_LOCKSTEPX=0 = with this tick's step
  // ... one that fires on the level's first tick counts from where he stands then (Amethyst 119550490 in GD, 2027-01-02, watched on every third tick: a step behind him from 0 on), and a still camera that looks at
  // an object so carried sees it a step behind him as well (142831332, 9215: a spider portal that grows with the way to the view's centre). GDLM_LOCKFIRST=0 = a step more at the start, none there
  // ... and where the press of a toggle orb stops it, it is stopped before that tick's step (the same play, 4764: left at 5911.673; ours 1.61 further). ONE sighting; for his height UNMEASURED. GDLM_ORBSTOP=0 = with that step
  const LOCKFIRST = ENV.GDLM_LOCKFIRST !== "0", ORBSTOP = ENV.GDLM_ORBSTOP !== "0";
  const LOCKSTEPX = ENV.GDLM_LOCKSTEPX !== "0", lockX0 = (s, t) => LOCKSTEPX && t.lockX && !t.lockCX && s.prev && Math.abs(s.x - s.prev[0]) < 3.4 ? s.prev[0] : LOCKSTEPX && t.lockX && !t.lockCX && !s.prev && !LOCKFIRST ? s.x - (s.dir || 1) * SPEEDS[s.sp].x * C.DT : s.x;
  // ... one that fires on the level's first tick starts a step before him (142831332 in GD, 9215), and a spider looks for its landing among the group as it stood a tick before (39113837 in GD, 12548)
  const lockBack = s => LOCKSTEPX && s.lockAt ? -(s.dir || 1) * SPEEDS[s.sp].x * C.DT : 0;
  function movesOf(w, g) {
    const L = w.trig && w.trig.list; if (!L) return null;
    let m = GMOVES.get(L);
    if (!m) { m = new Map(); L.forEach((t, i) => { if (t.kind !== "move" && t.kind !== "follow" && t.kind !== "pfollow" && t.kind !== "kfanim") return;
        const e = m.get(t.group) || { ks: [], multi: false }; e.ks.push(i); if (t.multi) e.multi = true; m.set(t.group, e); });
      GMOVES.set(L, m); }
    return m.get(g) || { ks: [], multi: false };
  }
  function groupOffset(w, s, g, depth) {
    let dx = 0, dy = 0;
    if (!s.fired) return [dx, dy];
    const mv = movesOf(w, g);
    if (mv && !mv.multi) { if (!mv.ks.length) return [dx, dy]; }
    // this group's own firings only: the first ones by trigger, then the repeats ("k.n") in the order they fired. Walking the whole
    // record instead cost Dash 2-4 ms a tick near its end (2026-12-25)
    const keys = mv ? mv.ks.filter(i => s.fired[i] !== undefined).map(String) : Object.keys(firedAll(s.fired));
    if (mv && mv.multi && s.nfire) {
      const again = [];
      for (const i of mv.ks) for (let n = 1; n <= (s.nfire[i] || 0); n++) if (s.fired[i + "." + n] !== undefined) again.push(i + "." + n);
      if (again.length > 1) again.sort((p, q) => s.fired[p] - s.fired[q]);
      keys.push(...again);
    }
    for (const k of keys) {
      const t = trigOf(w, k);
      if (t.group !== g) continue;
      if (t.kind === "follow") {
        if ((depth || 0) > 4) continue;
        const F = s.fol && s.fol[k];
        if (!F) continue;
        const cur = F.length > 2 ? [F[2], F[3]] : leadOff(w, s, t.fgroup, (depth || 0) + 1);
        dx += t.fx * (cur[0] - F[0]); dy += t.fy * (cur[1] - F[1]);
        continue;
      }
      if (t.kind === "pfollow") { const P = s.pf && s.pf[k]; if (P) dy += P; continue; }
      if (t.kind === "kfanim") { const f = s.fired[k]; if (f === undefined || f > s.tick) continue;
        let now = s.tick; if (s.stopped && s.stopped[k] !== undefined) now = Math.min(now, s.stopped[k]); if (s.paused && s.paused[k] !== undefined) now = Math.min(now, s.paused[k]);
        const el = (s.wseg ? wclk(s, now) - wclk(s, f) : now - f) - ((s.psum && s.psum[k]) || 0), O2 = kfOffset(t, el / C.TPS);
        dx += O2[0]; dy += O2[1]; continue; }
      if (t.kind !== "move") continue;
      const e = progress(s, t, k);
      if (e === null) continue;
      const d = t.target !== undefined ? (s.tgt && s.tgt[k]) || [0, 0] : [t.dx, t.dy];
      dx += d[0] * e; dy += d[1] * e;
      if ((t.lockX || t.lockY || t.lockC) && String(k) === String(t.k)) {
        const L = s.lockAt && s.lockAt[t.k];
        if (L) { if (L.length <= 2) PDEP = true; const ex = L.length > 2 ? L[2] : (t.lockCX ? camMidX(w, s) : s.x) + LOCKDX - (DUAL_API.lockDX || 0), ey = L.length > 2 ? L[3] : t.lockC ? camMid(w, s) : s.y;
          if (t.lockX) dx += (ex - L[0]) * (t.modX !== undefined ? t.modX : 1); if (t.lockY || t.lockC) dy += (ey - L[1]) * (t.modY !== undefined ? t.modY : 1); }
      }
    }
    return [dx, dy];
  }
  // how far a follow trigger's leader group has moved: GD follows the group's MAIN object's real position change each step
  // (GJBaseGameLayer::processFollowActions: target->m_positionX - m_lastPosition.x), so a leader turned about a centre
  // by a rotate trigger carries its followers along its arc (Water #4 in GD, ladder starts lab 2026-12-13: group 769 turned
  // 173 degrees about 771 drags the follower 772's spikes into the falling cube at x 383; the sim kept them still, moves only).
  // The main object is taken as the group's first object. GDLM_FOLROT=0 = the moves only (the old rule).
  const FOLLOW_ROT = ENV.GDLM_FOLROT !== "0";
  function leadOff(w, s, g, depth) {
    if (FOLLOW_ROT && w.trig && w.trig.list) {
      const B = w.base || w; if (!B.leadOf) B.leadOf = new Map();
      let L = B.leadOf.get(g);
      if (L === undefined) { L = null; const o = B.objects.find(q => groupsOf(q).includes(g));
        if (o) { const gs = groupsOf(o), rots = w.trig.list.filter(t => (t.kind === "rotate" || t.kind === "scale") && gs.includes(t.group) && t.cx !== undefined);
          if (rots.length) L = { o, gs, rots }; }
        B.leadOf.set(g, L); }
      if (L) { const P = poseOf(w, s, L.o, L.gs, L.rots, poseCache(w, s)); return [P[0] - L.o.x, P[1] - L.o.y]; }
    }
    return groupOffset(w, s, g, depth);
  }
  // one tick of a stepped advanced follow (GJBaseGameLayer::processAdvancedFollowAction, dt = 1 step at 240 Hz): the group's
  // offset s.afs[k] = [dx, dy, vx, vy, steer, processed]
  function afMainOf(w, g) {
    const B = w.base || w; if (!B.afMain) B.afMain = new Map();
    if (!B.afMain.has(g)) { const o = B.objects.find(q => groupsOf(q).includes(g)) || null, P = o && (B.posed || []).find(q => q.o === o);
      B.afMain.set(g, o ? { o, gs: groupsOf(o), rots: P ? P.rots : null } : null); }
    return B.afMain.get(g);
  }
  // where player 2 is for a trigger that follows him: in player 1's step as he stood before it, in his own where he is now; nowhere without a dual
  let afDeep = 0;
  const p2Ago = (s, n) => { const H = RIDELAG && (s.p2 ? s.rdH : DUAL_API.p2H), a = H && H[H.length - n - (s.p2 ? 0 : 1)]; return a || p2At(s); };
  const p2At = s => s.p2 ? [s.p2.x !== undefined ? s.p2.x : s.x, s.p2.y] : DUAL_API.trigX != null ? [s.x, s.y] : DUAL_API.p2xy || null;
  // a group with a parent object (key 274) is set by its parent, the others keep their distance to it. UNMEASURED (Spider #3: 600 under player 2). GDLM_AFPARENT=0 = each object on the spot
  const AFPARENT = ENV.GDLM_AFPARENT !== "0", parentOf = (w, g) => { const B = w.base || w; if (!B.afPar) { B.afPar = new Map(); for (const o of B.objects) if (o.props && o.props["274"]) for (const k of String(o.props["274"]).split(".")) if (+k) B.afPar.set(+k, o); } return B.afPar.get(+g); };
  function stepAfollow(w, s, t, k) {
    const S = t.afS, R = afMainOf(w, t.group); if (!R) return;
    const back = Math.round(S.dly * C.TPS);
    let tx, ty;
    if (t.afP) { if (back) { if (!s.ph || s.ph.length <= back) return; const h = s.ph[s.ph.length - 1 - back]; tx = h[0]; ty = h[1]; } else { tx = s.x; ty = s.y; } }
    else if (t.afP2) { const q = p2At(s); if (!q) return; tx = q[0]; ty = q[1]; }
    else { const L = afMainOf(w, t.afL); if (!L || L.o === R.o) return; if (back && s.tick - back < 0) return;
      const s2 = back ? Object.assign({}, s, { tick: s.tick - back }) : s, Q = poseOf(w, s2, L.o, L.gs, L.rots, new PoseCache(new Map())); tx = Q[0]; ty = Q[1]; }
    const P = poseOf(w, s, R.o, R.gs, R.rots, new PoseCache(new Map()));
    let dx = tx - P[0], dy = ty - P[1];
    const dist = Math.hypot(dx, dy);
    if (t.afX) dy = 0; else if (t.afY) dx = 0;
    if (S.rng && dist > S.rng) return;
    const A = (s.afs && s.afs[k]) || [0, 0, 0, 0, 0, 0];
    let [ox, oy, vx, vy, st] = A;
    if (!A[5] && S.sSpd) { const a = S.sDir * Math.PI / 180; if (!t.afX) vy = S.sSpd * Math.sin(a); if (!t.afY) vx = S.sSpd * Math.cos(a); }   // start direction's reference: UNCHECKED
    if (S.mode === 1) {
      const n = Math.hypot(dx, dy), ux = n > 0 ? dx / n : 0, uy = n > 0 ? dy / n : 0;
      let a = S.acc * 0.0001, fr = S.fr * 0.01;
      if (S.nearD > 0 && S.nearD > dist) { const q = 1 - dist / S.nearD; a += (S.nearA * 0.01 - a) * q; fr += (S.nearF * 0.01 - fr) * q; }
      if (fr) { const nx = vx * (1 - fr) + ux * a, ny = vy * (1 - fr) + uy * a; if (!t.afX) vy = ny; if (!t.afY) vx = nx; }
      else { if (!t.afX) vy += uy * a; if (!t.afY) vx += ux * a; }
    } else if (S.mode === 2) {
      const sp = Math.hypot(vx, vy); let ang = Math.atan2(vy, vx);
      const tg = S.tDir ? Math.atan2(dy, dx) : ang;
      let diff = tg - ang; while (diff > Math.PI) diff -= 2 * Math.PI; while (diff < -Math.PI) diff += 2 * Math.PI;
      let ap = S.steer * 0.01;
      if (S.sLow > 0 && sp <= S.rLow) ap = S.sLow * 0.01; else if (S.sHigh > 0 && S.rHigh > 0 && sp >= S.rHigh) ap = S.sHigh * 0.01;
      if (S.brk > 0 && Math.abs(diff) > S.brkA && sp > S.brkLim) ap = S.brkS * 0.01;
      st += (ap - st) / 10;
      // the decompile adds the steer unsigned (a lost sign, read as: turn by at most `st` toward the target)
      ang += Math.sign(diff) * Math.min(Math.abs(diff), st);
      if (!t.afX) vy = Math.sin(ang) * sp; if (!t.afY) vx = Math.cos(ang) * sp;
    } else if (dx || dy) { const inv = S.ease > 1 ? 1 / S.ease : 1; if (!t.afX) vy = dy * inv; if (!t.afY) vx = dx * inv; }
    if (S.maxs > 0) { const sp = Math.hypot(vx, vy); if (sp > S.maxs) { vx *= S.maxs / sp; vy *= S.maxs / sp; } }
    let sx = vx, sy = vy; if (t.afX) sy = 0; else if (t.afY) sx = 0;
    s.afs = Object.assign({}, s.afs); s.afs[k] = [ox + sx, oy + sy, vx, vy, st, 1];
  }
  // A group is scaled a little every tick, about where the centre is in THAT tick, so what one of them moves without the other stays as it was: Astro 139882519 in GD, 2026-12-30: a room
  // locked to the player with its centre, let go as it grows 1.6 times while the centre rides on, is 20 units further back than "all of the scale about the centre of now" (pieces logged at
  // 11700 and 11760). s.scE[group] = [x, y], how far the group is off that formula; s.scR = the running sums. A group that also turns is left as it was. GDLM_SCALESTEP=0 = as before
  const SCALESTEP = ENV.GDLM_SCALESTEP !== "0";
  function scaleGroups(T) {
    const M = new Map(), no = new Set(); for (const t of T.list) { if (t.kind === "rotate") no.add(t.group); else if (t.kind === "scale" && t.cx !== undefined) { if (!M.has(t.group)) M.set(t.group, []); M.get(t.group).push(t); } }
    return [...M].filter(([g]) => !no.has(g));
  }
  function stepScales(w, s, T) {
    if (!T.scg) T.scg = scaleGroups(T); if (!T.scg.length) return;
    let cache = null, R1 = null, E1 = null; const PD = PDEP;
    for (const [g, L] of T.scg) {
      const on = []; for (const t of L) for (const k of keysOf(s, t)) { const e = progress(s, t, k); if (e !== null) on.push([t, k, e]); } if (!on.length) continue;
      if (!cache) cache = poseCache(w, s);
      const m = cache.off(w, s, g), was = s.scR && s.scR[g], F = {}; let bx, by, fx = m[0], fy = m[1]; if (was) { bx = was[0] + m[0] - was[2]; by = was[1] + m[1] - was[3]; } else { bx = m[0]; by = m[1]; }
      let bad = false; for (const [t, k, e] of on) {
        let cx = t.cx, cy = t.cy; for (const h of t.cgroups) { const v = cache.off(w, s, h); cx += v[0]; cy += v[1]; }
        const sx = 1 + (t.sx - 1) * e, sy = 1 + (t.sy - 1) * e, q = was && was[4][k] || [1, 1]; if (!q[0] || !q[1]) bad = true; F[k] = [sx, sy];
        const rx = sx / (q[0] || 1), ry = sy / (q[1] || 1); bx = cx + (bx - cx) * rx; by = cy + (by - cy) * ry; fx = cx + (fx - cx) * sx; fy = cy + (fy - cy) * sy;
      }
      if (bad) { bx = fx; by = fy; }
      (R1 = R1 || { ...s.scR })[g] = [bx, by, m[0], m[1], F];
      const o = s.scE && s.scE[g] || [0, 0]; if (Math.abs(bx - fx - o[0]) > 1e-4 || Math.abs(by - fy - o[1]) > 1e-4) (E1 = E1 || { ...s.scE })[g] = [bx - fx, by - fy];
    }
    if (R1) s.scR = R1; if (E1) s.scE = E1; PDEP = PD;
  }
  // where object o (in groups gs, turned by rotates rots) is at state s: [x, y, extra turn]
  // ... and each object of a group that follows the player's y goes by its own height: 49 speed portals spread over a level all come to the player, whatever height they were
  // drawn at (Abyss of Darkness 49896559 in GD, 5602: the sim kept them as far apart as they are drawn and met none). The group's offset is its first object's (T.pf); the rest of
  // the way of another one shrinks by the same share every step. With a max speed (105) still as one body. GDLM_PFEACH=0 = one body always
  const PFEACH = ENV.GDLM_PFEACH !== "0";
  function pfOwn(w, s, o, gs) {
    let d = 0;
    for (const t of w.trig.pf) if (!(t.pmax > 0) && gs.includes(t.group)) for (const k of keysOf(s, t)) {
      const f = s.fired[k], y0 = (w.base || w).pfY && (w.base || w).pfY.get(t.group); if (f === undefined || y0 == null || !s.pf || s.pf[k] === undefined) continue;
      const end = Math.min(s.tick, f + t.dur - 1, s.stopped && s.stopped[k] !== undefined ? s.stopped[k] : Infinity);
      d += (y0 - o.y) * (1 - Math.pow(1 - Math.min(1, Math.max(0, 0.25 * t.pspd)), Math.max(0, end - f + 1)));
    }
    return d;
  }
  // a move trigger takes a speed portal up and down but not sideways: BIRTHDAY 152554545 in GD, 2026-12-28, 6205: a 2x one of a group 7.06 to the right is taken 0.19 past its
  // first edge, 6.9 before the moved one; and a 1x one twice (5356, 5363). The mode portal and the blocks of the same group go sideways. By a turn or a follow UNMEASURED.
  // GDLM_SPEEDX=0 = it goes along
  const SPEEDX = ENV.GDLM_SPEEDX !== "0", SPEED_IDS = new Set([200, 201, 202, 203, 1334]);
  // a rotate trigger turns its objects a little each step, so a move is turned only by the turning still to come after it: one made when the turn is over stays straight (Force #2 68048356
  // in GD, 2026-12-28, 8611: a door turned 45 degrees and opened by (-9, 9) after it, its spike at 12420.72, 601.15 = the turned place + (-8.9, 8.9); ours had the opening turned too).
  // [x, y] to add to the pose that turns every move by the whole turn. Not for locks and follows, nor where the object is scaled. GDLM_TURNLEFT=0 = the whole turn for all
  const TURNLEFT = ENV.GDLM_TURNLEFT !== "0", TLMEMO = new WeakMap(), rotv = (a, x, y) => { const r = a * Math.PI / 180, c = Math.cos(r), n = Math.sin(r); return [x * c + y * n, y * c - x * n]; };
  function turnLeft(w, s, gs, rots) {
    if (s.wseg || !w.trig || !w.trig.list) return null;
    let R = null;
    for (const t of rots) { if (t.kind === "scale") return null; if (t.cx === undefined) continue; for (const k of keysOf(s, t)) { const f = s.fired[k]; if (f === undefined || f > s.tick) continue; if (s.psum && s.psum[k] || s.paused && s.paused[k] !== undefined) return null;
      (R || (R = [])).push({ t, f, n: Math.min(s.tick, s.stopped && s.stopped[k] !== undefined ? s.stopped[k] : Infinity) - f - (t.lag || 0) }); } }
    if (!R) return null;
    let X = 0, Y = 0; const at = (q, tick) => { const el = Math.min(tick - q.f - (q.t.lag || 0), q.n); return el < 0 ? 0 : q.t.dur > 0 ? ease(q.t.ease, q.t.rate, el / q.t.dur) : 1; };
    for (const g of gs) { const mv = movesOf(w, g); for (const i of mv.ks) { const m = w.trig.list[i]; if (m.kind !== "move" || m.lockX || m.lockY || s.fired[i] === undefined) continue;
      const Q = R.filter(q => !q.t.cgroups.includes(g)); if (!Q.length) continue;
      for (const k of keysOf(s, m)) { const f = s.fired[k]; if (f === undefined || f > s.tick) continue; if (s.psum && s.psum[k] || s.paused && s.paused[k] !== undefined) return null;
        const M = { t: m, f, n: Math.min(s.tick, s.stopped && s.stopped[k] !== undefined ? s.stopped[k] : Infinity) - f - (m.lag || 0) }, end = f + (m.lag || 0) + Math.min(M.n, m.dur || 0);
        let on = false, sig = ""; for (const q of Q) if (end > q.f) { on = true; sig += w.trig.list.indexOf(q.t) + "," + (q.f - f) + "," + Math.min(q.n, q.t.dur || 0) + "|"; } if (!on) continue;   // over before any turn began: turned with the rest
        let memo = TLMEMO.get(m); if (!memo) TLMEMO.set(m, memo = new Map()); sig += end - f; let z = memo.get(sig);
        if (!z) { const A = tick => { let a = 0; for (const q of Q) if (end > q.f) a += q.t.deg * at(q, tick); return a; }, T = s.tick, all = A(T); let c = 0, n = 0, e0 = 0;
          for (let u = Math.min(f + (m.lag || 0) + (m.dur > 0 ? 1 : 0), end); u <= end; u++) { const e = at(M, u), v = rotv(all - A(u), e - e0, 0); c += v[0]; n += v[1]; e0 = e; }
          const v = rotv(all, e0, 0); z = [c - v[0], n - v[1]]; if (memo.size > 5000) memo.clear(); memo.set(sig, z); }
        const d = m.target !== undefined ? (s.tgt && s.tgt[k]) || [0, 0] : [m.dx, m.dy]; let dx = d[0] * z[0] - d[1] * z[1], dy = d[0] * z[1] + d[1] * z[0];
        for (const q of Q) if (end <= q.f) [dx, dy] = rotv(q.t.deg * at(q, s.tick), dx, dy);   // a turn after it turns it whole
        X += dx; Y += dy; } } }
    return X || Y ? [X, Y] : null;
  }
  // A CENTRE THAT IS TURNED ITSELF TAKES WHAT TURNS ABOUT IT ALONG: a saw that circles a saw that circles a third one, both in the group of the first turn, stays as far from its centre as it was
  // drawn (Digital Descent 37456092 in GD, 2027-01-02, 26446: saw 188 at 45846.66, 161.78, 67 from the one it circles; ours 370 off and not in his way). The centre of turn i is where the turns
  // before it in the list put it: that is the same as GD's little step each tick, whatever the order. Only for an object those turns take as well; one they do not: UNMEASURED, as before.
  // GDLM_CENTRETURN=0 = the centre by its moves only
  const CENTRETURN = ENV.GDLM_CENTRETURN !== "0";
  function centreOf(w, s, rots, i, off, depth) {
    const t = rots[i], co = off(t.cgroups); let cx = t.cx + co[0], cy = t.cy + co[1];
    if (CENTRETURN && depth < 5) for (let j = 0; j < i; j++) { const u = rots[j]; if (u.kind === "scale" || u.cx === undefined || u.cgroups === t.cgroups || !t.cgroups.includes(u.group)) continue;
      for (const k of keysOf(s, u)) { const e = progress(s, u, k); if (!e) continue; const c = centreOf(w, s, rots, j, off, depth + 1), v = rotv(u.deg * e, cx - c[0], cy - c[1]); cx = c[0] + v[0]; cy = c[1] + v[1]; } }
    return [cx, cy];
  }
  function poseOf(w, s, o, gs, rots, cache) {
    const hit = cache.sh.get(o); if (hit) return hit;
    const dep0 = PDEP; PDEP = false;
    const off = list => { let dx = 0, dy = 0; for (const g of list) { const v = cache.off(w, s, g); dx += v[0]; dy += v[1]; } return [dx, dy]; };
    const [dx, dy] = off(gs);
    let px = SPEEDX && SPEED_IDS.has(o.id) && !w.base ? o.x : o.x + dx, py = o.y + dy, turn = 0, scx = 1, scy = 1;
    if (s.fired && rots) for (const t of rots) for (const key of keysOf(s, t)) {
      const e = progress(s, t, key);
      if (e === null) continue;
      if (t.kind === "scale") {
        const fx = 1 + (t.sx - 1) * e, fy = 1 + (t.sy - 1) * e;
        if (t.cx !== undefined) { const co = off(t.cgroups), cx = t.cx + co[0], cy = t.cy + co[1]; px = cx + (px - cx) * fx; py = cy + (py - cy) * fy; }
        scx *= fx; scy *= fy;
        continue;
      }
      const a = t.deg * e;
      if (t.cx !== undefined) {
        const co = centreOf(w, s, rots, rots.indexOf(t), off, 0), cx = co[0], cy = co[1];
        const r = a * Math.PI / 180, c = Math.cos(r), sn = Math.sin(r), ux = px - cx, uy = py - cy;
        px = cx + ux * c + uy * sn; py = cy - ux * sn + uy * c;
      }
      if (!t.lock) turn += a;
    }
    if (s.scE) for (const g of gs) { const v = s.scE[g]; if (v) { px += v[0]; py += v[1]; } }
    if (TURNLEFT && s.fired && rots && rots.length && !w.base) { const L = turnLeft(w, s, gs, rots); if (L) { px += L[0]; py += L[1]; } }
    if (s.fired && w.trig && w.trig.af) for (const g of gs) for (const t of w.trig.af.get(g) || []) {
      if (t.afS) { if (s.afs) for (const k of keysOf(s, t)) { const A = s.afs[k]; if (A) { px += A[0]; py += A[1]; } } continue; }
      let on = false; for (const k of keysOf(s, t)) { const v = s.fired[k]; if (v !== undefined && v < s.tick && !(s.stopped && s.stopped[k] !== undefined)) on = true; }
      if (!on) continue;
      let tx, ty, seat = null;
      if (t.afP) { PDEP = true; const q = whoAt(s, false); tx = q[0]; ty = q[1]; }
      else if (t.afP2) { PDEP = true; const q = p2Ago(s, afDeep + afTele); if (!q) continue; tx = q[0]; ty = q[1]; seat = seatTurn(w, s, g, q); }
      else { const B = w.base || w; if (!B.afLead) B.afLead = new Map();
        if (!B.afLead.has(t.afL)) B.afLead.set(t.afL, B.objects.find(q => groupsOf(q).includes(t.afL)) || null);
        const L = B.afLead.get(t.afL); if (!L || L === o) continue;
        const v = off(groupsOf(L).filter(q => q !== g)); tx = L.x + v[0]; ty = L.y + v[1];
        // ... and a leader that itself follows something is where that puts it (Spider #3: group 10 on 53, 53 on player 2)
        if (ENV.GDLM_AFP2 !== "0" && afDeep < 4 && groupsOf(L).some(q => q !== g && w.trig.af.has(q))) { afDeep++; const Q = poseOf(w, s, L, groupsOf(L), null, new PoseCache(new Map())); afDeep--; tx = Q[0]; ty = Q[1]; PDEP = true; } }
      const P = AFPARENT && parentOf(w, g); if (P && P !== o) { const v = seat === null ? [o.x - P.x, o.y - P.y] : rotv(seat, o.x - P.x, o.y - P.y); tx += v[0]; ty += v[1]; }
      if (seat !== null) turn += seat;
      if (!t.afY) px = tx; if (!t.afX) py = ty;
    }
    if (PFEACH && s.pf && s.fired && w.trig && w.trig.pf) py += pfOwn(w, s, o, gs);
    let ay = 0;
    if (s.fired && w.trig && w.trig.area) { const L = AREAPARENT ? areaParent(w, o) : null, A = areaOff(w, s, L ? px + L[0] : px, L ? py + L[1] : py, L && L[2] ? gs.concat(L[2].filter(g => !gs.includes(g))) : gs, cache, o); px += A[0]; py += ay = A[1]; if (A.length > 2) { scx *= A[2]; scy *= A[3]; turn += A[4]; if (L && A[4] && AREASWING) { const v = swingBy(L, A[4]); px += v[0]; py += v[1]; } } }
    const r = [px, py, turn, scx, scy, ay];   // ay: how much of the height an area move gives (AREAPUSH)
    if (!PDEP) cache.sh.set(o, r);
    PDEP = dep0 || PDEP;
    return r;
  }
  // The pose cache (2026-12-09, DIFFICULTY.md "Pose cache"): where the moved objects are depends on the trigger state
  // (fired, stopped, paused, ... -- copied on write, so many search states at one tick share the same objects) and the
  // tick, not on the player, except lock-to-player moves still running and player-centred area moves. Group offsets and
  // object poses that do not read the player go in one map shared by every state with the same trigger state and tick;
  // the ones that do stay per call (PDEP marks them). ~70% of a capped community solve was re-posing the same objects for
  // each state. GDLM_POSECACHE=0 = a fresh map per call (the old way).
  let PDEP = false;
  const POSECACHE = !(typeof process !== "undefined" && process.env && process.env.GDLM_POSECACHE === "0");
  const PCTX = new WeakMap();
  function PoseCache(sh) { this.sh = sh; this.lo = null; }
  PoseCache.prototype.off = function (w, s, g) {
    let v = this.sh.get(g); if (v !== undefined) return v;
    if (this.lo && (v = this.lo.get(g)) !== undefined) { PDEP = true; return v; }
    const d0 = PDEP; PDEP = false; v = groupOffset(w, s, g);
    if (PDEP) (this.lo || (this.lo = new Map())).set(g, v); else this.sh.set(g, v);
    PDEP = d0 || PDEP; return v;
  };
  function poseCache(w, s) {
    if (!POSECACHE || !s.fired) return new PoseCache(new Map());
    let L = PCTX.get(s.fired); if (!L) { L = []; PCTX.set(s.fired, L); }
    // field by field, not over a list of names: s[name] is a slow lookup each time (PERF.md "One class of state")
    for (const c of L) if (c.w === w && c.tick === s.tick && c.stopped === s.stopped && c.paused === s.paused && c.psum === s.psum && c.wseg === s.wseg && c.tgt === s.tgt
      && c.fol === s.fol && c.lockAt === s.lockAt && c.nfire === s.nfire && c.pf === s.pf && c.afs === s.afs && c.scE === s.scE) return new PoseCache(c.map);
    const c = { w, tick: s.tick, map: new Map(), stopped: s.stopped, paused: s.paused, psum: s.psum, wseg: s.wseg, tgt: s.tgt, fol: s.fol, lockAt: s.lockAt, nfire: s.nfire, pf: s.pf, afs: s.afs, scE: s.scE };
    if (L.length >= 6) L.shift(); L.push(c);
    return new PoseCache(c.map);
  }
  // area moves (3006) on an object at (px, py) in groups gs: the summed offset (see readTriggers "area")
  // linked objects (key 108) with an area parent among them (key 279) all move by the parent's distance; with several parents by the leftmost one
  // (SAMMAN 152688999 in GD, 2026-12-25: a cube on a linked tile at 1125 whose spike at 1117.5 is a parent too, ticks 883-885: down 2.720, by
  // 1117.5 2.720, by its own x 2.381; the tile at 1185 with its spike at 1192.5 by its own x). GDLM_AREAPARENT=0 = each by its own place.
  // [dx, dy] from the object to its parent, null = its own; not in a turned frame
  // Which one: the leftmost of the linked objects that an area trigger moves at all, whether or not it is marked 279 (Celebration Station 143564993 in
  // GD, 2026-12-26: dead on tick 3018 there and in the sim since). GDLM_AREALINK=0 = only one marked 279
  const AREALINK = ENV.GDLM_AREALINK !== "0";
  const AREAPARENT = ENV.GDLM_AREAPARENT !== "0";
  // ... marked it must be, as an area parent (279) or a group parent (34): 1483 linked objects without either go each by its own place (Artificial level 139168426 in GD,
  // 2026-12-28, 7913: a spike at 10140 down its whole 30, the leftmost linked object at 9240). GDLM_AREAMARK=0 = the leftmost linked one, marked or not
  const AREAMARK = ENV.GDLM_AREAMARK !== "0";
  // an area trigger's turn (3007) swings a linked object around that parent as well, the whole piece as one (Astro 139882519 in GD, watched, 2026-12-30: a row of spikes at (7815..7905, 924) about its
  // parent at (7860, 960), 4965-5220: 7.8 aside and 7.9 lower at 11.15 degrees; the sim turned each on the spot and flew by the one that killed him). GDLM_AREASWING=0 = on the spot
  const AREASWING = ENV.GDLM_AREASWING !== "0";
  // ... and the piece goes by its parent's groups: only the parent has to be in the one the trigger names (Force #3 110772842 in GD, 2026-12-30, 17359: a spike of a piece whose
  // parent alone is in the turn's group, killed him 97 left of and 45 over where it was built). GDLM_AREAPIECE=0 = each by its own groups
  const AREAPIECE = ENV.GDLM_AREAPIECE !== "0";
  const swingBy = (L, deg) => { const r = deg * Math.PI / 180, c = Math.cos(r), sn = Math.sin(r); return [L[0] - L[0] * c - L[1] * sn, L[1] + L[0] * sn - L[1] * c]; };
  // how far an area trigger takes an object of a linked piece by its parent, in x (0 = it has none that moves): once round the parent and the parent's own way
  function pieceReach(objects, trig, moved) {
    const w = { objects, trig }; return o => { const L = areaParent(w, o); if (!L || !L[2] || !L[2].length) return 0; let r = 0; for (const g of L[2]) { const m = moved.get(g); if (m) r += m.dx; } return r + (AREASWING ? 2 * Math.hypot(L[0], L[1]) : 0); };
  }
  function areaParent(w, o) {
    const k = o.props && o.props["108"]; if (!k || w.base) return null;
    if (!w._areaPar) { const M = w._areaPar = new Map(); for (const q of w.objects) if (q.props && q.props["108"] && (AREALINK ? (!AREAMARK || q.props["279"] === "1" || q.props["34"] === "1") && groupsOf(q).some(g => w.trig.area.has(g)) : q.props["279"] === "1")) { const e = M.get(q.props["108"]); if (!e || q.x < e.x) M.set(q.props["108"], q); } }
    const q = w._areaPar.get(k); return q && (q.x !== o.x || q.y !== o.y) ? [q.x - o.x, q.y - o.y, AREAPIECE ? groupsOf(q).filter(g => w.trig.area.has(g)) : null] : null;
  }
  // while a static camera (1914) holds the view, an area trigger about the camera's centre (538 = -3) goes by the object that camera looks at, where its
  // own triggers have it: Not water (142831332) in GD, 2026-12-25, ticks 2925-3270: the camera looks at an object locked 30 ahead of the player, and the
  // tiles under the cube sink as if the centre were there, not 75 ahead. One that holds the height only (101 = 2) leaves x to the player (139832800, 1856). The camera's own way to a new target is not in. GDLM_AREACAM=0 = always 75
  const AREACAM = ENV.GDLM_AREACAM !== "0";
  const FLIPROBOT = ENV.GDLM_FLIPROBOT !== "0"; // a standing robot at a gravity portal keeps that tick's gravity step, like the cube (not one a teleport moved on that tick: main level 20, 8130)
  const SCALEMIN = ENV.GDLM_SCALEMIN !== "0"; // a scale trigger factor under 0.01 counts as 0.01
  // ... one that looks at an object that never moves as well (Swaggy 152702190 in GD, 2027-01-02, 7818: a camera held at 10005 has an area scale shrink a speed portal at 10155 to 0.979 or less, so it is met a tick later).
  // ONE sighting. GDLM_AREASTILL=0 = 75 ahead of the player there
  // (not in the first 0.8 s of a first attempt, when GD's camera is still parked: lost in a dream 146197533 kills attempt 1 on tick 1, attempt 2 from the same place lives)
  const AREASTILL = ENV.GDLM_AREASTILL !== "0";
  function camTarget(w, s, cache) {
    if (w.base || !w.staticCams) return null;
    const c = camNow(w.staticCams, s); if (!c || c.end || !c.aim && (!AREASTILL || s.tick < 192 && !(w.base || w).second)) return null; if (!c.aim) return [c.yOnly ? s.x + 75 : c.cx, c.cy];
    const was = LOCKDX; if (LOCKFIRST && !was && s.lockAt) { LOCKDX = lockBack(s); cache = new PoseCache(new Map()); } const P = poseOf(w, s, c.aim.o, c.aim.gs, c.aim.rots, cache); LOCKDX = was; return [c.yOnly ? s.x + 75 : P[0], P[1]];
  }
  const AREAEDGE = ENV.GDLM_AREAEDGE !== "0", EDGEZOOM = ENV.GDLM_EDGEZOOM !== "0";
  // Edit area move / rotate / scale (3011-3013): sets values of an area effect that is on, each gliding from what it is to the new one over key 10 seconds with
  // ease 242 / 243; -99 (or no key) = left alone; 51 = the group the area trigger is in, or with 355 its effect id (225). The 2.2081 decompile's
  // triggerAreaEffectAnimation and EnterEffectInstance::loadTransitions / updateTransitions; an edit before the effect is on does nothing. Force #3 (110772842) in
  // GD, 2026-12-29, 4084: a spiked roof let down from 45 to 15 kills the ball. GDLM_AREAEDIT=0 = none
  const AEKEYS = { len: "222", off: "220", offY: "252", mf: "263", mb: "264", dz: "282", dist: "218", ang: "231", mx: "237", my: "239", asx: "233", asy: "235", deg: "270", rfade: "288" };
  function readAreaEdit(t, p) {
    t.set = {}; t.byEid = p["355"] === "1"; t.dur = (+p["10"] || 0) * C.TPS; t.ein = +p["242"] || 0; t.rin = p["243"] !== undefined ? +p["243"] : 2; t.delay = (+p["63"] || 0) * C.TPS;
    for (const k in AEKEYS) { const v = p[AEKEYS[k]]; if (v !== undefined && +v !== -99) t.set[k] = k === "len" ? v | 0 : +v; }
  }
  function bindAreaEdits(list, t) {
    const e = list.filter(u => u.kind === "aedit" && (u.byEid ? t.eid && u.group === t.eid : u.group && t.ags.includes(u.group)));
    if (e.length) t.edits = e;
  }
  // the area trigger t (on since tick f) with its edits so far; depends on the tick and the fired triggers only, so the states that share those share it
  function areaNow(s, t, f, cache) {
    const key = "ae" + t.k; let r = cache.sh.get(key); if (r) return r;
    const E = [];
    for (const e of t.edits) for (const k of keysOf(s, e)) { const v = s.fired[k]; if (v !== undefined && v + e.delay <= s.tick && v + e.delay >= f) E.push([v + e.delay, e]); }
    r = t;
    if (E.length) {
      E.sort((a, b) => a[0] - b[0] || a[1].i - b[1].i); r = { ...t };
      for (const k in AEKEYS) {
        let from = t[k], cur = null;   // cur: [start tick, edit, from]
        const at = (tick) => { if (!cur) return from; const q = cur[1].dur > 0 ? (tick - cur[0]) / cur[1].dur : 1; return q >= 1 ? cur[1].set[k] : cur[2] + (cur[1].set[k] - cur[2]) * ease(cur[1].ein, cur[1].rin, q); };
        for (const [v, e] of E) if (e.set[k] !== undefined) cur = [v, e, at(v)];
        r[k] = at(s.tick);
      }
    }
    cache.sh.set(key, r); return r;
  }
  // the random part of an area move (keys 219, 221, 223, 232, 238, 240, 253: plus or minus so much) is the same on every first attempt of a freshly started GD: a table of 2000 numbers from -1 to 1
  // (GD's own generator from seed 0) and for each object a place in it, drawn from a second one, from 0 too, as it is made and again as the level is reset, in GD's order of making them: a portal that shows
  // makes one object more (its back half), a teleport portal three (one when hidden). Measured on Buzz Wave 152894176 in GD, 2026-12-29 (59 objects of two groups to 0.004; two plays alike), the order on
  // Treasure #3 as well. A second attempt, or a level opened after another, has other shifts. The scale (3008) and turn (3007) ones are not in; the 7 is from ONE level. GDLM_AREAVAR=0 = none
  const AREAVAR = ENV.GDLM_AREAVAR !== "0", VAR0 = +(ENV.GDLM_VAR0 || 7); let VART = null;
  const HALVES = new Set([10, 11, 2926, 12, 13, 47, 111, 660, 745, 1331, 1933, 99, 101, 286, 287, 45, 46]);
  const extraOf = o => { const hid = !!o.props && o.props["135"] === "1"; return o.id === 747 ? (hid ? 1 : 3) : HALVES.has(o.id) && !hid ? 1 : 0; };
  const lcg = s => (Math.imul(s, 214013) + 2531011) >>> 0;
  function varPlaces(w) {
    if (w._varI) return w._varI;
    if (!VART) { VART = new Float32Array(2000); for (let i = 0, s = 0; i < 2000; i++) { s = lcg(s); VART[i] = (s >>> 16 & 0x7fff) / 32767 * 2 - 1; } }
    const M = new Map(), O = w.objects; let s = 0; for (let k = O.reduce((n, o) => n + 1 + extraOf(o), VAR0); k > 0; k--) s = lcg(s);
    for (const o of O) { s = lcg(s); M.set(o, Math.trunc((s >>> 16 & 0x7fff) / 32767 * 1900)); for (let k = extraOf(o); k > 0; k--) s = lcg(s); }
    return w._varI = M;
  }
  function areaVary(w, t, o) {
    const c = varPlaces(w).get(o); if (c === undefined) return t;
    const r = { ...t }; for (const [k, col, v] of t.vary) r[k] = t[k] + v * VART[c + col];
    if (r.len !== t.len) r.len = r.len | 0; return r;
  }
  // "player 1" (-1) and "player 2" (-2) as an area's centre, and player 1 as what a group follows, are that player in the other one's step too (Haunted #2 110398067, 23764: spikes that sink 120 behind player 1
  // stood in the way of player 2's lift, 145 behind him). Player 2 with no dual: player 1. GDLM_AREAWHO=0 = whoever is moving
  const AREAWHO = ENV.GDLM_AREAWHO !== "0", whoAt = (s, two) => { if (AREAWHO) { if (two) return s.p2 || DUAL_API.p2xy ? p2At(s) || [s.x, s.y] : [s.x, s.y]; if (typeof DUAL_API.trigX === "number" && DUAL_API.p1y !== undefined) return [DUAL_API.trigX, DUAL_API.p1y]; } return [s.x, s.y]; };
  function areaOff(w, s, px, py, gs, cache, o) {
    let ax = 0, ay = 0, asx = 1, asy = 1, turn = 0, sc = false;
    const A = w.trig.area, live = [];
    for (const g of gs) for (const t of A.get(g) || []) {
      let f = -1; for (const k of keysOf(s, t)) { const v = s.fired[k]; if (v !== undefined && v + (t.delay || 0) <= s.tick && v > f) f = v; }
      if (f >= 0) live.push([t, f]);
    }
    if (!live.length) return [0, 0];
    // a later area move with the same effect id replaces an earlier one (on any group)
    let latest = cache.sh.get("areaEid");   // depends on the fired triggers only: shared like the poses
    if (!latest && live.some(([t]) => t.eid)) { latest = new Map(); cache.sh.set("areaEid", latest);
      for (const t of (w.trig.areaList || (w.trig.areaList = w.trig.list.filter(t => t.kind === "area" && t.eid)))) for (const k of keysOf(s, t)) {
        const v = s.fired[k]; if (v !== undefined && v <= s.tick && !(latest.get(t.eidk) >= v)) latest.set(t.eidk, v); } }
    for (const [t0, f] of live) {
      if (t0.eid && latest && latest.get(t0.eidk) > f) continue;
      const t1 = t0.edits ? areaNow(s, t0, f, cache) : t0, t = t1.vary && !w.base && !w.second ? areaVary(w, t1, o) : t1;
      let cx, cy;
      if (t.center) { if (t.acx === undefined) continue; let dx = 0, dy = 0;
        for (const g of t.acgroups) { const v = cache.off(w, s, g); dx += v[0]; dy += v[1]; }
        cx = t.acx + dx; cy = t.acy + dy; }
      else if (t.spec === -3) { PDEP = true; const c = AREACAM ? camTarget(w, s, cache) : null; cx = c ? c[0] : viewX(w, s); cy = c ? c[1] : s.cyv !== undefined ? s.cyv + viewUp(w, s) : s.y; }    // the camera's centre, measured in GD (area lab station 18, 2026-12-25; 79.7 before)
      else if (t.spec === -1 || t.spec === -2) { PDEP = true; const q = whoAt(s, t.spec === -2); cx = q[0]; cy = q[1]; }
      else if (t.spec <= -4 && t.spec >= -11 && AREAEDGE) {
        // the screen's corners and edges: -4 bottom left, -5 left, -6 top left, -7 bottom, -8 top, -9 bottom right, -10 right,
        // -11 top right; GD's view is 569 x 320 at zoom 1. Buzz Wave (152894176) drops its floor in at the right edge and out at
        // the left one; read as (0, 0) the spikes hung over the start. The camera's height is a guess (the band's middle, else
        // the ground view's 70 or the player's height). UNCHECKED in GD. GDLM_AREAEDGE=0 = centre (0, 0)
        PDEP = true; const side = t.spec === -7 || t.spec === -8 ? 0 : t.spec >= -6 ? -1 : 1, up = t.spec === -5 || t.spec === -10 ? 0 : t.spec === -6 || t.spec === -8 || t.spec === -11 ? 1 : -1;
        // a zoom moves them: 284.5 / zoom from the view's middle, itself 75 / zoom ahead (Force #3 110772842 in GD, camera logged, 2026-12-30: the left edge 232.8 behind him at 0.9, 261.9 at 0.8;
        // its swinging spikes meet him by it, 17359). GDLM_EDGEZOOM=0 = as at zoom 1
        const Z = EDGEZOOM && (w.base || w).camZooms, z = Z && offAt(Z, s.x, SPEEDS[s.sp].x) || 1;
        cx = (EDGEZOOM ? viewX(w, s) : Math.max(CAMX0, s.x + 75)) + side * 284.5 / z; cy = (s.cyv !== undefined ? s.cyv + viewUp(w, s) : isFinite(s.ceilY) ? (s.floorY + s.ceilY) / 2 : Math.max(70, s.y)) + up * 160 / z; }
      else { cx = 0; cy = 0; }
      let dist, sign;
      if (t.dir === 1 || t.dir === 2) {
        const adj = (t.dir === 1 ? px - (cx + t.off) : py - (cy + t.offY));   // 220 / 252 = Offset / Offset Y: they shift the centre
        dist = t.two ? Math.abs(adj) * (adj >= 0 ? t.mb : t.mf) : adj * (adj >= 0 ? t.mb : t.mf); sign = adj;   // as the decompile: behind the centre the distance is negative (ratio 0: inbound = in place, else fully moved); two directions (283) = either side (a guess)
      } else { dist = Math.hypot(px - (cx + t.off), py - (cy + t.offY)); sign = py - cy; }
      const len = t.len;
      let r = len ? dist / len : (dist > 0 ? 1 : 0);
      if (t.dz) r = (r - t.dz) / (1 - t.dz);
      r = r >= 1 ? 1 : r <= 0 ? 0 : r;
      if (t.inb) r = 1 - r;
      if (r >= 1) continue;
      // the IN ease on both sides of the centre: MEASURED (area lab in GD, 2026-12-25: all 20 move stations within 0.005 units; the
      // old "out ease on one side" was up to 15 off). Key 261 (its own out ease, a guess) keeps the old choice. GDLM_AREAEASE=old
      const inn = sign <= 0 || !(t.eo || AREAEASE_OLD);
      const e = inn ? ease(t.ein, t.rin, r) : ease(t.eout, t.rout, r);
      if (t.aturn) { if (t.deg) { turn += (1 - e) * t.deg; sc = true; } continue; }
      if (t.ascale) { if (t.asx !== 1 || t.asy !== 1) { asx *= (t.asx - 1) * (1 - e) + 1; asy *= (t.asy - 1) * (1 - e) + 1; sc = true; } continue; }
      if (t.xy) { ax += (1 - e) * t.mx; ay += (1 - e) * t.my; continue; }
      let m = t.dist, ux, uy;
      if (!m) continue;
      if (t.rel) { const dx = px - cx, dy = py - cy, mag = Math.hypot(dx, dy);
        if (t.rfade > mag) m *= mag / t.rfade; ux = mag > 0 ? dx / mag : 0; uy = mag > 0 ? dy / mag : 0; }
      else { const a = (t.ang - 90) * Math.PI / 180; ux = Math.cos(a); uy = Math.sin(a); }
      ax += (1 - e) * m * ux; ay += (1 - e) * m * uy;
    }
    return sc ? [ax, ay, asx, asy, turn] : [ax, ay];
  }
  // for drawing: the objects triggers move, where they are in state s ({i, o: moved copy, off})
  function posedObjects(w, s) {
    const cache = poseCache(w, s);
    return (w.posed || []).map(p => {
      const [x, y, turn, scx, scy] = poseOf(w, s, p.o, p.groups, p.rots, cache);
      const o = Object.assign({}, p.o, { x, y, rot: (p.o.rot || 0) + turn });
      if (scx !== 1 || scy !== 1) o.props = scaledProps(p.o, scx, scy);
      return { i: p.i, o, off: !!(s.off && p.groups.some(g => s.off[g])) };
    });
  }
  // an object's keys with a scale trigger's factors on top of its own scale (32 uniform, 128 / 129 x / y)
  function scaledProps(o, scx, scy) {
    const p = Object.assign({}, o.props), base = p["32"] !== undefined ? +p["32"] : 1;
    p["128"] = String((p["128"] !== undefined ? +p["128"] : base) * scx); p["129"] = String((p["129"] !== undefined ? +p["129"] : base) * scy);
    return p;
  }
  // A solid a trigger turns keeps an upright box: GD's cube stood level on Dash's swinging platform (object 242, tilted
  // 0.3 to 3 degrees) at the height of its unturned top, where the box around the turned block had put it 0.12 higher and
  // rising (the main level Dash played in GD 2026-12-24, ticks 485-494; knowledge/mains/gdruns). GDLM_TURNEDSOLID=old = the
  // box around the turned block
  const TURNEDSOLID = ENV.GDLM_TURNEDSOLID !== "old";
  // a slope too keeps the steepness it was built with, only its place goes along (93878047 in GD, run17m, 17691-17742 and 17869-17929: two 2:1 slopes turned 3 to 6 degrees).
  // GDLM_TURNEDSLOPE=0 = the slope turns
  const TURNEDSLOPE = ENV.GDLM_TURNEDSLOPE !== "0";
  const turnedRot = (b, turn) => { const r = (b.o.rot || 0) + turn; return TURNEDSOLID && (b.kind === "solid" || TURNEDSLOPE && b.kind === "slope" && !((b.o.rot || 0) % 90)) && r % 90 ? Math.round(r / 90) * 90 : r; };
  // BLOCKTHROW: last tick's push v0 (in the player's own speed units), this tick's v1
  // ... a cube keeps it into a ship portal: thrown up at 20 he comes out of it at 9.361 and slows by 0.103 a tick, as after a pad (Death #3 43537990 in GD, 2027-01-02, 20205-20215; ours cut to 8).
  // The only ship of some 950 plays that leaves a portal that fast. Other modes UNMEASURED. GDLM_LIFTCUBE=0 = cut to the cap
  const LIFTCUBE = ENV.GDLM_LIFTCUBE !== "0";
  // a ship keeps that speed over its cap (Power #5 76421638 in GD, 2026-12-29, 9396 and 10820: thrown at 19.556 and 19.271, then 0.069 less a tick; the sim cut it to 8). GDLM_LIFTSHIP=0 = cut
  const LIFTSHIP = ENV.GDLM_LIFTSHIP !== "0", LIFTUFO = ENV.GDLM_LIFTUFO !== "0";   // ... a UFO too (Strange #3 99230232, 9208: a mini one thrown at 17.821, then 0.152 less a tick). GDLM_LIFTUFO=0 = cut
  function throwOff(s, v0, v1) {
    const g = s.grav, v = Math.min(v0 * g, 20);
    if (v0 * g <= 5 || v1 * g >= v0 * g || Math.abs(v0 - v1) <= 0.5) return;
    if (s.vy * g <= v) { s.vy = g * q3(v); s.grounded = false; if (LIFTSHIP && (s.mode === "ship" || LIFTUFO && s.mode === "ufo" || LIFTCUBE && s.mode === "cube") && v > (s.mini ? 9.412 : C.SHIP_UP)) s.boost = true; }
    s.onSlope = false; s.gI = undefined;
  }
  // how far triggers moved block b up on this tick; an area move about the player too, so he is taken a tick back as well (Not water 142831332 in
  // GD, 2026-12-25, tick 2103: a cube going up at 8.7 meets the side of a tile 8.26 under its top that rises 0.001 a tick, and is put on it, its
  // speed kept). GDLM_AREARISE=0 = such a tile counts as still
  const AREARISE = ENV.GDLM_AREARISE !== "0";
  // the place on a block that is remembered for the jump snap is measured, on a block a rotate trigger turns, from where it was last DRAWN (a frame every 4 ticks): Fantasy #4 89465157
  // in GD, 2026-12-29, stepped on a tile at 5656, the snap of 5730 lands at -0.9932 from the block's middle = the tile's place at 5651, not 5655 (-1.193). ONE sample; blocks only moved
  // do not lag (9 snaps in 5 levels). GDLM_TURNLAG=0 = where it is
  const TURNLAG = ENV.GDLM_TURNLAG !== "0";
  function turnLag(w, s, b) {
    if (!TURNLAG || !b.dyn || !b.rots || !b.rots.some(r => r.kind === "rotate")) return 0;
    const q = clone(s), n = s.tick % 4 + 1; q.tick = s.tick - n; q.x = s.x - n * SPEEDS[s.sp].x * C.DT;
    return poseOf(w, s, b.o, b.groups, b.rots, poseCache(w, s))[0] - poseOf(w, q, b.o, b.groups, b.rots, poseCache(w, q))[0];
  }
  function blockRise(w, s, b) {
    const q = clone(s); q.tick = s.tick - 1; if (AREARISE) q.x = s.x - SPEEDS[s.sp].x * C.DT;
    // with a lock to his y running, where he was as the tick began: his own jump of this very tick is not in the block yet (Portal #3 93878047, 8303: a jump under an H block on the
    // lock's first tick was thrown by "a block rising 2.39"). GDLM_LOCKSTEP=0 = where he is now
    if (LOCKSTEP && s.prev && s.lockAt) { const p = clone(s); p.y = s.prev[1]; q.y = s.prev[3] === undefined ? p.y : s.prev[3]; return poseOf(w, p, b.o, b.groups, b.rots, poseCache(w, p))[1] - poseOf(w, q, b.o, b.groups, b.rots, poseCache(w, q))[1]; }
    return poseOf(w, s, b.o, b.groups, b.rots, poseCache(w, s))[1] - poseOf(w, q, b.o, b.groups, b.rots, poseCache(w, q))[1];
  }
  // a rising cube's or robot's feet are `deep` under the top of block b, which rises itself: is he put on it? The reach is LAND plus the block's own
  // rise. The robot: four in GD (152688999 tick 3236, 10.04 deep on a block rising 0.05; 26618473 tick 3260, 9.87; 152685340 tick 11583, 8.15;
  // 28200611 tick 8175, 5.01; the first not at 10.97 the tick before). GDLM_ROBOTRISE=0 = the cube only, reach LAND
  const PADEDGE = ENV.GDLM_PADEDGE !== "0";
  const PADOG = ENV.GDLM_PADOG !== "0";
  // ... nor an upside-down cube: a press on the tick after the pad threw it is no jump (72282 in GD, 2026-12-26, tick 3641, two plays). GDLM_PADOGCUBE=0 = it jumps
  const PADOGCUBE = ENV.GDLM_PADOGCUBE !== "0";
  // ... nor one a blue pad turns off its ceiling (Bloodbath 10565740 in GD, 2026-12-28, 26568: tapped two ticks after it, no flip). GDLM_BLUEOG=0 = it still flips
  const BLUEOG = ENV.GDLM_BLUEOG !== "0";
  const ROBOTCUBE = ENV.GDLM_ROBOTCUBE !== "0";
  const ROBOTRISE = ENV.GDLM_ROBOTRISE !== "0";
  // ... and the spider (152755949 in GD, 2026-12-26, tick 8602: rising at 4.64, 9.2 under a block that goes up 0.02 a tick, put on it with its speed
  // kept; not at 10.2 the tick before). GDLM_SPIDERRISE=0 = cube and robot only
  const SPIDERRISE = ENV.GDLM_SPIDERRISE !== "0";
  const liftable = m => m === "cube" || (ROBOTRISE && m === "robot") || (SPIDERRISE && m === "spider");
  // the same at the low end of a floor slope whose foot goes up (here by shrinking about its middle, 0.004 a tick): a rising cube that touches its
  // side with his feet less than LAND under the slope's line, drawn on before the foot, is put on that line, his speed kept (149517742 in GD,
  // 2026-12-26, tick 451: 4.7 under it at vy 6.5, the first tick he touches). ONE sample. GDLM_SLOPERISE=0 = he flies on beside the slope
  const SLOPERISE = ENV.GDLM_SLOPERISE !== "0";
  function footRise(w, s, b) {
    const q = clone(s); q.tick = s.tick - 1; if (AREARISE) q.x = s.x - SPEEDS[s.sp].x * C.DT;
    const a = poseOf(w, s, b.o, b.groups, b.rots, poseCache(w, s)), z = poseOf(w, q, b.o, b.groups, b.rots, poseCache(w, q));
    return a[1] - z[1] + (b.y1 - b.y0) / 2 * (z[4] / a[4] - 1);
  }
  // a UFO still rising is set level with the high end of a moving slope that falls away ahead of it once its middle is over the slope, its feet just under that level, and then rides
  // down it (Force #3 110772842 in GD, 2026-12-30, 17036: 1.2 under at 1.496, a 1:2 slope sinking 0.1 a tick; not at 1.5 under with the middle 0.1 before it). The depth 1.9 is the
  // one a moved block's top has (RISESNAP), a GUESS here. ONE sighting; still slopes and other modes left alone. GDLM_UFOONTO=0 = it flies on through
  const UFOONTO = ENV.GDLM_UFOONTO !== "0";
  const ufoOnto = (s, b, h, held) => { if (!UFOONTO || !b.dyn || s.mini || s.grav !== 1 || !(b.up < 0) || s.vy <= 0 || s.onSlope || s.x <= b.x0 || s.x - h * Math.tan(Math.atan(b.rise) / 2) >= b.x0 || s.y - h >= b.y1 || s.y - h < b.y1 - 1.9) return false;
    s.y = b.y1 + h; s.grounded = s.onSlope = true; s.vy = climbV("ufo", s, b, held, 0, -SPEEDS[s.sp].x * b.rise / 0.9); s.slopeRise = -b.rise; s.slopeI = b.i; return true; };
  // ... and from there the flat block before the slope, level with its high end, does not hold him: he goes down the slope once his foot point is past its start (17037)
  const ufoOffBlock = (s, b, h, objs) => UFOONTO && s.grav === 1 && !s.mini && s.vy <= 0 && objs.some(q => q.kind === "slope" && q.i === s.slopeI && q.dyn && !q.ceil && q.up < 0 && Math.abs(q.x0 - b.x1) < 0.5 && Math.abs(q.y1 - b.y1) < 0.5 && s.x - h * Math.tan(Math.atan(q.rise) / 2) >= q.x0);
  function slopeRises(w, s, b, m, h, px0) {
    if (!SLOPERISE || !b.dyn || m !== "cube" || s.grav !== 1 || b.up < 0 || s.vy <= 0 || s.onSlope || !touching(s, b)) return false;
    const x = s.x + h * Math.tan(Math.atan(b.rise) / 2); if (x >= b.x0 || px0 + h > b.x0) return false;
    const y = b.y0 - (b.x0 - x) * b.rise + h;
    if (s.y >= y || y - s.y > LAND || footRise(w, s, b) <= 1e-4) return false;
    s.y = y; return true;
  }
  // the block must rise by 0.001 a tick at least (143564993 in GD, 2026-12-26, tick 2136: 2.9 deep on a tile rising 0.0008 he is not lifted, a tick
  // later he is; 142831332 above is lifted at 0.0012). The cut between the two is a guess. GDLM_LIFTMIN=0 = 0.0001
  const LIFTMIN = ENV.GDLM_LIFTMIN !== "0";
  function risesUnder(w, s, b, deep) {
    if (deep > LAND + (ROBOTRISE ? 2 : 0)) return false;
    const up = blockRise(w, s, b) * s.grav; return up > (LIFTMIN ? 1e-3 : 1e-4) && deep <= LAND + (ROBOTRISE ? up : 0);
  }
  // an orb an area turn (3007) has turned is touched by the turned boxes, his too, for good, also once it stands straight again: WORLDWIDE
  // (145352194) in GD, 2026-12-26, tick 708: a ball over the corner of an orb back at 0 degrees, 33 to its right and 30 above, his upright box 0.13
  // into it, his turned one clear of it: the press did nothing. ONE press. GDLM_AREATURNORB=0 = the upright boxes
  const AREATURNORB = ENV.GDLM_AREATURNORB !== "0";
  // ... a pad too (145352194 in GD, 2026-12-28, 898: a ball's upright box 1.7 in at its corner, its turned one clear: not thrown). GDLM_AREATURNPAD=0 = orbs only
  const AREATURNPAD = ENV.GDLM_AREATURNPAD !== "0";
  function areaTurned(w, s, b) {
    if (b.aturnT === undefined) { b.aturnT = null;
      if (AREATURNORB && (b.kind === "orb" || AREATURNPAD && b.kind === "pad") && !w.base && !((b.o.rot || 0) % 90)) { const L = w.trig.list.filter(t => t.aturn && t.deg && b.groups.some(g => (w.trig.area.get(g) || []).includes(t))); if (L.length) b.aturnT = L; } }
    return !!b.aturnT && b.aturnT.some(t => keysOf(s, t).some(k => s.fired[k] !== undefined && s.fired[k] <= s.tick));
  }
  // a portal a rotate trigger has taken all the way round stands upright again and is still met as a turned one, by the player's turned box (Treasure #3 116662608 in GD, 2026-12-30, 4017-4021:
  // a 2x speed portal turned twice by 360, 8.8 of a rolling ball's edge past it before it counts, three ticks later than the upright boxes). ONE sighting. GDLM_FULLTURN=0 = as an upright one
  const FULLTURN = ENV.GDLM_FULLTURN !== "0", PORTALKIND = new Set(["speed", "mode", "gravity", "size", "teleport", "dual", "solo", "mirror"]);
  const fullTurn = (b, turn) => FULLTURN && turn !== 0 && PORTALKIND.has(b.kind) && !b.obb;
  const asTurned = b => b._ft || (b._ft = { ...b, _ft: null, _mv: null, obb: { cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, c: 1, s: 0, hw: (b.x1 - b.x0) / 2, hh: (b.y1 - b.y0) / 2 } });
  // the dynamic objects near the player, moved to where they are now (toggled-off ones left out)
  function nearDyn(w, s, out, allRows) {
    if (!w.dyn || !w.dyn.length) return out;
    const cache = poseCache(w, s);
    // the dynamic objects whose reach meets this 30-unit column (+-40), kept per column in w.dyn's order: the scan of every
    // moving object each step cost 32 us a step with 990 of them (tools/flylab.js layout C, crowd 30) against 9 with 90
    if (w._dynColsOf !== w.dyn) { w._dynColsOf = w.dyn; w._dynCols = new Map(); }
    const col = Math.floor(s.x / 30);
    let list = w._dynCols.get(col);
    if (!list) { const lo = col * 30 - 40, hi = col * 30 + 70; list = w.dyn.filter(b => !(b.reach[1] < lo || b.reach[0] > hi)); w._dynCols.set(col, list); }
    const shared = out;   // near()'s own list: copied before the first object goes in
    for (const b of list) {
      if (b.reach[1] < s.x - 40 || b.reach[0] > s.x + 40) continue;
      if (s.off && b.groups.some(g => s.off[g])) continue;
      // rotates: the object's centre turns about the centre object (both where their moves put them),
      // and the object itself turns with it unless locked
      const P = poseOf(w, s, b.o, b.groups, b.rots, cache), [px, py, turn, scx, scy, ay] = P;
      if (b.secCheck && Math.abs((s.x > 0 ? Math.floor(s.x / 100) : 0) - (px > 0 ? Math.floor(px / 100) : 0)) > 1) continue;   // GD's collision sections (see makeWorld)
      if (w.ySec && !allRows && Math.abs(yCell(s.y) - yCell(py)) > 1 && !(b.o.props && b.o.props["511"] === "1")) continue;
      if (out === shared) out = shared.slice();
      if (turn % 360 || scx !== 1 || scy !== 1) {
        // the turned / scaled copy rides on the pose (shared by the states that share it: no hitbox rebuilt per state)
        if (!P._e || P._b !== b) { const hb = O.hitbox(Object.assign({}, b.o, { x: px, y: py, rot: turnedRot(b, turn) }, scx !== 1 || scy !== 1 ? { props: scaledProps(b.o, scx, scy) } : {}));
          P._b = b; P._e = { ...b, ...hb, obb: hb.obb, mx: 0, my: 0, up0: py - b.o.y }; }   // up0: how far it stands off its built height (standOn)
        out.push(P._e);
      } else {
        const mx = px - b.o.x, my = py - b.o.y;
        if (!mx && !my) {
          if (areaTurned(w, s, b)) { if (!b._at) b._at = { ...b, outer: true, obb: { cx: b.o.x, cy: b.o.y, c: 1, s: 0, hw: (b.x1 - b.x0) / 2, hh: (b.y1 - b.y0) / 2 } }; out.push(b._at); }
          else out.push(fullTurn(b, turn) ? asTurned(b) : b);
          continue; }
        // the moved copy is kept on the object while its offset stays (a group parked after its move): no copy a step
        const ty = AREAPUSH ? my : Math.round((my - ay) * 1e6) / 1e6;
        if (b._mx !== mx || b._my !== my || b._mv.ty !== ty) { b._mx = mx; b._my = my; b._mv = { ...b, ty, x0: b.x0 + mx, x1: b.x1 + mx, y0: b.y0 + my, y1: b.y1 + my, mx, my, _mv: null, _ft: null }; }   // a spread, never Object.assign({}, b): see clone
        out.push(fullTurn(b, turn) ? asTurned(b._mv) : b._mv);
      }
    }
    return out;
  }

  // the level's secret coins (id 142) in x order: { k (bit), i, x1, o }; one list per level (the base world's objects)
  function coinList(w) {
    const b = w.base || w;
    if (!b._coins) b._coins = b.items.filter(it => it.coin).sort((p, q) => p.o.x - q.o.x || p.o.y - q.o.y).map((it, k) => ({ k, i: it.i, x1: it.x1, o: it.o }));
    return b._coins;
  }
  function coinBit(w, it) { for (const c of coinList(w)) if (c.i === it.i) return c.k; return -1; }   // by object index: the same in every frame world
  // coins split states only when the run must take them (needCoins); a plain solve merges twins that differ by a coin
  // in a level with listeners (event / collision triggers, STORYFIGHT.md) a press can switch groups on and off and queue
  // spawns, so two states at the same place differ by what is on and what is still to come: both go in the solvers' keys
  // (both maps are copied before they are written to, so what a map says is worked out once: a boss fight has hundreds of each)
  const OFFSAY = new WeakMap(), LASTFIRE = new WeakMap();
  function offSay(off) { let a = OFFSAY.get(off); if (a === undefined) { a = ""; for (const g in off) if (off[g]) a += g + ","; OFFSAY.set(off, a); } return a; }
  function lastFire(f) { let m = LASTFIRE.get(f); if (m === undefined) { m = -1; for (const k in f) if (f[k] > m) m = f[k]; LASTFIRE.set(f, m); } return m; }
  const LISKEY = s => {
    let p = s.pend ? s.pend.length : 0; if (s.fired && lastFire(s.fired) > s.tick) for (const k in s.fired) if (s.fired[k] > s.tick) p++;
    return (s.off ? offSay(s.off) : "") + "/" + p + "/" + (s.lis ? s.lis.length : 0); };
  // touch triggers (key 11) fire only when the player's box meets them, so two states at the same place can differ by a
  // block a touch moved: the fired touches near the player go in the keys too (CHAOTIC 151677971: a jump fires two touch
  // moves that raise group 6; merged with the twin that walked under them, the solver kept the one that dies, 2.7%)
  const TOUCHKEY = (w, s) => { const T = (w.base || w).trig; if (!T || !T.touch.length || !s.fired || TOUCH_OFF) return "";
    let a = ""; for (const t of T.touch) if (t.live && s.fired[t.k] !== undefined && t.x > s.x - 900) a += t.k + ","; return a; };
  const TOUCH_OFF = typeof process !== "undefined" && process.env && process.env.GDLM_TOUCHKEY === "0";
  const COINKEY = (w, s) => ((w.base || w).needCoins ? (s.coins || 0) : 0) + ((w.base || w).trig && ((w.base || w).trig.listen || (w.base || w).trig.rings) ? "|" + LISKEY(s) : "") + TOUCHKEY(w, s);
  function coinCount(s) { let n = 0, c = s.coins || 0; while (c) { n += c & 1; c >>= 1; } return n; }
  // the fields of a state that hold an object's place in the level's list, and the maps keyed by a trigger's place in the
  // world's (list: a plain list of such places): what a state of one version of a level needs renamed to stand in another
  // (lib/incsolve.js, lib/difficulty.js). A new field that names an object or a trigger goes in here
  const STATE_REFS = { object: ["slopeI", "snapI", "gI", "dtI", "tpI", "mpI", "cslEdge"], trigger: ["fired", "stopped", "offDone", "tnext", "lockAt", "paused", "psum", "tgt", "fol", "nfire", "pf", "afs"], list: ["lis"] };
  // a teleport that puts him inside his band, right against its edge too, leaves the band as it was: Project Muse (31912642) starts as a
  // two-player UFO whose player 2 is put exactly at the roof (285 of 300) on tick 33 and has to stay there. A cube has no band to be in: keep it moving's (152388952) is put
  // high up, then takes a spider portal and falls in from above. GDLM_TPEDGE=0 = he flew off over the roof
  function tpInBand(s) {
    const h = s.mini ? 9 : 15;
    return ENV.GDLM_TPEDGE !== "0" && s.ceilY < Infinity && s.y - h >= s.floorY - 0.01 && s.y + h <= s.ceilY + 0.01;
  }
  // A safe head (an H block, 1859) stopped under a block. A touch trigger that fills the block's own box is still met: the
  // player is in it before he is put back under it (a block hit from below that answers, like CHAOTIC 151677971's two at
  // block 178, the second of which takes the spike ahead out of the floor's way). GDLM_BUMPTOUCH=0 = only where he is put.
  const BUMPTOUCH = ENV.GDLM_BUMPTOUCH !== "0";
  // a cube held in a gap just its own height under an H block stands again on the very tick its jump is stopped, so it jumps every tick, not every second: at the floor's
  // end it is held up by that last jump a tick longer (Acid #3 124602136 in GD, tick 2414). GDLM_HEADSTAND=0 = on the ground again only a tick later
  const HEADSTAND = ENV.GDLM_HEADSTAND !== "0";
  // ... and a cube already falling whose head the block catches up with, sinking faster than he falls, is set under it at a speed of 1 (Portal #3 93878047 in GD, 2026-12-28, 8119 and
  // 11322: -0.212 before, -1 after). GDLM_HEADPRESS=0 = falls on through it
  const HEADPRESS = ENV.GDLM_HEADPRESS !== "0";
  // ... and it stays on his head for as long as it sinks faster than he falls; a speed past 1 is kept (Mystery #4 56026863 in GD, 2026-12-29, 7459-7473: y goes with the
  // roof, -0.906 a tick, the speed on from -1.216 to -4). GDLM_HEADPRESSON=0 = the first tick only
  const HEADPRESSON = ENV.GDLM_HEADPRESSON !== "0";
  // ... however fast the roof comes, up to GD's 10 deep: 4.27 in a tick (Swaggy 152702190 in GD, 2027-01-02, 12707: 795.000 -> 790.730, a room that drops round him). GDLM_HEADPRESSMAX=2 = only a slow one
  const HEADPRESSMAX = +(ENV.GDLM_HEADPRESSMAX || 10);
  const headPressed = (w, s, b, h) => { if (!HEADPRESS || !(s.hArm > 0) || !b.dyn || b.oneway || s.mode !== "cube" || s.vy * s.grav >= 0 || !HEADPRESSON && s.vy * s.grav < -1) return false;
    const deep = s.grav === 1 ? s.y + h - b.y0 : b.y1 - (s.y - h); if (deep <= 0 || deep > HEADPRESSMAX || blockRise(w, s, b) * s.grav >= -1e-3) return false;
    s.y = s.grav === 1 ? b.y0 - h : b.y1 + h; if (s.vy * s.grav > -1) s.vy = -s.grav; return true; };
  function armNow(s, objs, m) { if (m === "cube" || m === "robot" || m === "spider") for (const b of objs) if (b.kind === "modifier" && b.d.mod === "headSafe" && touching(s, b)) { s.hArm = 1; break; } }
  // a cube that bumps its head on a block (an H block armed) remembers THAT block for the next landing's jump snap, as one it stood on; of several side by side the one GD's loop
  // meets last (Magic #2 29416734 in GD, 11712 -> 11789: head on the block at 16035, landing on the one 120 on and 30 lower = the half-speed pattern, x +1). GDLM_HEADSNAP=0 = only blocks
  // under the feet count
  const HEADSNAP = ENV.GDLM_HEADSNAP !== "0";
  // ... but in a gap just his own height, where he stands on the floor again in the same tick, it is the floor's block (Mystery #4 56026863 in GD, 2026-12-29, 7957 -> 8049: no snap; with
  // the roof's block it was the 150 on, 30 lower pattern, x +1). GDLM_GAPSNAP=0 = the roof's
  const GAPSNAP = ENV.GDLM_GAPSNAP !== "0";
  function gapFloor(s, objs, h) {
    const face = q => s.grav === 1 ? q.y1 : q.y0, foot = s.y - h * s.grav, L = objs.filter(q => q.kind === "solid" && Math.abs(face(q) - foot) < 1e-3 && q.x0 <= s.x + h && q.x1 >= s.x - h).sort(bySec);
    if (!L.length) return false;
    const q = L[L.length - 1], cx = (q.x0 + q.x1) / 2; s.snapI = q.i; s.snapCx = cx; s.snapCy = (q.y0 + q.y1) / 2; s.snapD = s.x - cx; s.snapNo = undefined; return true;
  }
  function headSnap(s, b, h, objs) {
    const face = q => s.grav === 1 ? q.y0 : q.y1, L = objs.filter(q => q.kind === "solid" && !q.oneway && Math.abs(face(q) - face(b)) < 1e-6 && q.x0 <= s.x + h && q.x1 >= s.x - h);
    if (!L.includes(b)) L.push(b); L.sort(bySec);
    const q = L[L.length - 1], cx = (q.x0 + q.x1) / 2; s.snapI = q.i; s.snapCx = cx; s.snapCy = (q.y0 + q.y1) / 2; s.snapD = s.x - cx; s.snapNo = undefined;
  }
  // a cube whose head runs into a block within a moment of its last gravity change is stopped there, set level with the block and still, where it would die later on
  // (Thinking Space II 119544028 in GD, 2026-12-31, 12496: a mini cube 21 ticks after a green orb. The soonest head death after a change in the recorded plays: 110 ticks,
  // 75206202). ONE sighting; the cut of 24 ticks (0.1 s) is a GUESS between the two. GDLM_FLIPSAFE=0 = it dies at once, another number = that many ticks
  const FLIPSAFE = ENV.GDLM_FLIPSAFE === undefined ? 24 : +ENV.GDLM_FLIPSAFE;
  const flipSeen = (s) => { if (s.gvS !== s.grav) { if (s.gvS !== undefined) s.gvT = s.tick - 1; s.gvS = s.grav; } };
  // ... of two blocks his head is in, the farther one stops him, and if that puts him into the block under his feet he stands on it and jumps the tick after (Digital Descent 37456092 in GD,
  // 2027-01-02, 20579: a mini cube upside down, one block 1.16 past the other, 0.16 into the one over it: 475.000, off again at 20580; 20582, the first block alone: 474.000, he falls). In a gap just his own
  // height he stands only a tick later upside down, without an H block: the same play, 20368 and 20374, a jump every sixth tick, ours every fifth; upright at once (20271), as HEADSTAND. GDLM_TWOHEADS=0 = the first block, standing at once
  const TWOHEADS = ENV.GDLM_TWOHEADS !== "0";
  const farHead = (s, b, i, objs) => { for (const o of objs) if (o.kind === "solid" && !o.oneway && (s.grav === 1 ? o.y0 < b.y0 && s.y < o.y0 : o.y1 > b.y1 && s.y > o.y1) && innerHit(s, o, i)) b = o; return b; };
  const flipStand = (s, h, objs) => { if (s.grounded && s.grav === -1 && !(s.hArm > 0)) s.grounded = false;
    for (const o of objs) { if (o.kind !== "solid" || o.oneway || s.x + h <= o.x0 || s.x - h >= o.x1) continue; const d = s.grav === 1 ? o.y1 - (s.y - h) : s.y + h - o.y0; if (d > 1e-3 && d < 1) { s.y = s.grav === 1 ? o.y1 + h : o.y0 - h; s.grounded = true; s.wasG = false; return; } } };
  const flipSafe = (s, b, i, h, objs) => { if (!(FLIPSAFE > 0) || s.mode !== "cube" || b.oneway || s.gvT === undefined || s.tick - s.gvT > FLIPSAFE || s.vy * s.grav <= 0 || !(s.grav === 1 ? s.y < b.y0 : s.y > b.y1) || !innerHit(s, b, i)) return false;
    if (TWOHEADS) b = farHead(s, b, i, objs); const g0 = s.grounded; headStop(s, b, h, objs); if (TWOHEADS && !g0) flipStand(s, h, objs); if (FLIPSTILL) s.spH = true; return true; };
  // ... and so stopped he does not turn until he falls faster than 2 x gravity (1.916), as a cube that has landed: still up to 1.944, turning again the tick after (Digital Descent 37456092 in GD, 2027-01-01,
  // 15199-15209; Thinking Space II 119544028, 12496; Firework 75206202, 22502: nine ticks each; 66 plain head bumps in the recorded plays go on turning). Ours turned on, and met a portal turned 17 degrees a tick
  // early. GDLM_FLIPSTILL=0 = he turns on
  const FLIPSTILL = ENV.GDLM_FLIPSTILL !== "0";
  const standsStill = (s, m, grav0) => { if (!s.spH) return false; if (s.act || s.mode !== "cube" || m !== "cube" || s.grav !== grav0 || s.grounded || s.dashing) { s.spH = undefined; return false; }
    if (s.vy * s.grav < -1.916) s.spH = undefined; s.spin = undefined; return true; };
  // ... and his head meeting a roof block is a landing for the snap too: in a gap his own height, hopping with the button down at half speed, the roof's next block came 60 on and 60 over the floor block
  // he had stood on: x +1 (Haunted #2 110398067 in GD, 2027-01-01, 20453: the spider portal behind it a tick sooner). GDLM_HEADSHIFT=0 = only blocks under the feet move him
  const HEADSHIFT = ENV.GDLM_HEADSHIFT !== "0";
  function headShift(s, h, objs, b) {
    if (!HEADSHIFT || s.mode !== "cube" || s.snapI === undefined || s.snapNo) return;
    const P = SNAP_PAT[s.sp] || SNAP_PAT[1], f = q => s.grav === 1 ? q.y0 : q.y1;
    for (const q of objs) if (q.kind === "solid" && !q.oneway && q.i !== s.snapI && Math.abs(f(q) - f(b)) < 1e-6 && q.x0 <= s.x + h && q.x1 >= s.x - h) {
      const cx = (q.x0 + q.x1) / 2, dx = cx - s.snapCx, dy = ((q.y0 + q.y1) / 2 - s.snapCy) * s.grav, near = (a, d) => Math.abs(dx - a) <= P.max && Math.abs(dy - d) <= P.max;
      if (near(P.side, 30) || near(P.far, -30) || near(P.near, 60)) { const d = cx + s.snapD - s.x; s.x = Math.fround(s.x + Math.sign(d) * Math.min(Math.abs(d), P.max)); return; }
    }
  }
  // a ball or cube on the ground that a portal makes a spider keeps that tick's own step: the smaller box no longer reaches the floor. One jumping in a gap just his height (an H block over him) goes on up
  // till the smaller box meets the roof, and falls from there (Haunted #2 110398067 in GD, 2027-01-01, 20486: 1.5 up, speed 0, three tries). GDLM_SHRINKROOF=0 = he stays as high as the cube was
  const SHRINKROOF = ENV.GDLM_SHRINKROOF !== "0";
  function shrunk(s, m, yMoved, vyMoved, objs, g0) {
    if (!(m === "ball" || SHRINKCUBE && m === "cube") || ENV.GDLM_SHRINKFALL === "0") return;
    if (g0 && Math.abs(s.y - yMoved) < 1) { s.y = yMoved; s.vy = vyMoved; s.grounded = false; return; }
    if (!SHRINKROOF || m !== "cube" || !(s.hArm > 0) || !(vyMoved * s.grav > 0)) return;
    const h = halfOf(s), g = s.grav, b = objs.find(q => q.kind === "solid" && !q.oneway && q.x0 < s.x + h && q.x1 > s.x - h && (g === 1 ? q.y0 > s.y && q.y0 < yMoved + h : q.y1 < s.y && q.y1 > yMoved - h));
    if (b) { s.y = g === 1 ? b.y0 - h : b.y1 + h; s.vy = 0; s.grounded = false; }
  }
  function headStop(s, b, h, objs) {
    headShift(s, h, objs, b);
    if (BUMPTOUCH) s.bumpY = s.y;
    s.y = s.grav === 1 ? b.y0 - h : b.y1 + h; if (s.vy * s.grav > 0) s.vy = 0;
    if (HEADSTAND && !s.grounded) for (const o of objs) if (o.kind === "solid" && o !== b && s.x + h > o.x0 && s.x - h < o.x1 && Math.abs(s.grav === 1 ? s.y - h - o.y1 : o.y0 - s.y - h) < 1e-3) { s.grounded = true; s.wasG = false; break; }
    if (HEADSNAP && s.mode === "cube" && !(GAPSNAP && s.grounded && gapFloor(s, objs, h))) headSnap(s, b, h, objs);
  }

  function startState(w) {
    const b = w && (w.base || w), q = b && b.trig && b.trig.queue;
    const s = startState0(w);
    if (q && q.rots.length) s.d = s.x;   // progressX: the run's distance, the "x" of a level that turns (2900)
    return s;
  }
  // how far a run has come: its x, or in a level that turns its gameplay (2900) the distance travelled -- x goes up,
  // down and back there (its frame's coordinate, see frameWorld), the distance only grows
  const progressX = s => (s.d !== undefined ? s.d : s.x);
  // The level header's start settings (GD 2.2081 LevelSettingsObject: kA2 start mode 0 cube, 1 ship, 2 ball, 3 UFO,
  // 4 wave, 5 robot, 6 spider, 7 swing; kA3 mini; kA8 dual; kA11 flipped gravity). GJBaseGameLayer::setupLevelStart
  // applies them in this order: flip gravity, dual (player 2 the other way up), mini (both players), then the mode
  // with no portal, so the flying band sits on the ground (updateDualGround with no portal object: floor 0 --
  // ASSUMED, not measured). Before 2026-11-25 only kA4 (speed) was read: Bloodbath (10565740) starts as a ship and
  // the sim ran it as a cube (DIFFICULTY.md "Community demons"). Not read: kA20 reverse, kA28 mirror (view only).
  const START_MODES = ["cube", "ship", "ball", "ufo", "wave", "robot", "spider", "swing"];
  function startOf(header) {
    const v = k => { const r = new RegExp("(?:^|,)" + k + ",([^,;]*)").exec(header || ""); return r ? r[1] : null; };
    const st = { mode: START_MODES[+v("kA2") || 0] || "cube", mini: v("kA3") === "1", dual: v("kA8") === "1", flip: v("kA11") === "1" };
    return st.mode === "cube" && !st.mini && !st.dual && !st.flip ? null : st;
  }
  function startState0(w) {
    const s = clone({ tick: 0, x: C.START_X, y: C.SIZE / 2, vy: 0, grav: 1, sp: w ? w.startSpeed : 1,
                      mode: "cube", floorY: 0, ceilY: Infinity,
                      grounded: true, onSlope: false, dashing: false, used: [], buffered: false, ring: false,
                      dead: false, done: false, why: "", killer: null, act: "", rot: 0 });   // clone: with every other field there, undefined
    // items carried in from the attempt before (persistent items, LIVES.md): w.itemStart, set per attempt by lib/lives.js
    const its = w && (w.base || w).itemStart;
    if (its) s.it = Object.assign({}, its);
    const sy = w && (w.base || w).spawnY;
    if (sy != null && sy !== s.y) { s.y = sy; s.grounded = sy <= C.SIZE / 2; }
    const st = w && (w.base || w).start;
    if (!st) return s;
    if (st.flip) s.grav = -1;
    if (st.mini) s.mini = true;
    if (st.mode !== "cube") {
      s.mode = st.mode; s.grounded = false;
      if (BAND[st.mode]) { s.floorY = 0; s.ceilY = BAND[st.mode]; }
    }
    if (st.dual) {
      // player 2: a copy the other way up (lib/dual.js keeps its own fields in s.p2); every mode has a band in dual
      const H = D.dualBandOf(DUAL_API, s.mode);   // as lib/dual.js setBand
      s.floorY = 0; s.ceilY = H; s.dualBand = true; s.dualY = s.y; s.grounded = false;
      s.p2 = clone(s); s.p2.used = []; s.p2.grav = -s.grav; s.p2.p2 = null;
    }
    return s;
  }
  // GD keeps vertical speed on a 0.001 grid: every velocity step is rounded (gdsolver's qVy,
  // measured: a 0.0432 step goes 0 -> 0.043 -> 0.086 -> 0.129).
  const q3 = v => Math.round(v * 1000) / 1000;
  // spread, not Object.assign({}, s): on V8 (node 22) Object.assign into {} of a 20+ field state makes a dictionary-mode
  // object -- 5.8 us a copy and slow field reads in step() -- where a spread keeps the fast shape (64 ns). Every solver,
  // window measure and replay clones states: humanCost spent 45% of its time copying (lib/incsolve.js session, 2026-11-23)
  // Since 2026-12-23 not a spread either: once states of several shapes had been spread at one place, V8 gave every copy a
  // hidden class of its own (15,822 classes along the 22,997 states of GDLM 110), so step() was compiled for a class that
  // never came back and ran in V8's slow path. A State writes every field a state can have, always in this order, so all
  // states are one class. A new field of a state goes in here too (tests/fast_states.js fails without it), and a copy of a
  // state is GD.cloneState(s), never { ...s } (PERF.md "One class of state").
  function State(s) {
    this.tick = s.tick; this.x = s.x; this.y = s.y; this.vy = s.vy; this.grav = s.grav; this.sp = s.sp; this.mode = s.mode;
    this.floorY = s.floorY; this.ceilY = s.ceilY; this.grounded = s.grounded; this.onSlope = s.onSlope;
    this.dashing = s.dashing; this.used = s.used ? s.used.slice() : []; this.buffered = s.buffered; this.ring = s.ring; this.dead = s.dead;
    this.done = s.done; this.why = s.why; this.killer = s.killer; this.act = s.act; this.rot = s.rot; this.wasHeld = s.wasHeld;
    this.mini0 = s.mini0; this.mode0 = s.mode0; this.wasG = s.wasG; this.noCtlWas = s.noCtlWas; this.offH = s.offH; this.btnUp = s.btnUp; this.qv = s.qv; this.hDead = s.hDead; this.lb = s.lb;
    this.robotLet = s.robotLet; this.hovL = s.hovL; this.prev = s.prev; this.seen = s.seen; this.og = s.og; this.waveOn = s.waveOn; this.grew = s.grew;
    this.slopeRise = s.slopeRise; this.snapSl = s.snapSl; this.vsT = s.vsT; this.udTipT = s.udTipT; this.udTipK = s.udTipK; this.udwT = s.udwT; this.udX = s.udX; this.udY = s.udY; this.udT = s.udT; this.udUp = s.udUp; this.heT = s.heT; this.tPrT = s.tPrT; this.stIn = s.stIn; this.tPrT2 = s.tPrT2; this.slT = s.slT; this.tipT = s.tipT; this.riseT = s.riseT; this.hrT = s.hrT; this.repT = s.repT; this.sqT = s.sqT; this.sqE = s.sqE; this.slowL = s.slowL; this.buT = s.buT; this.buR = s.buR; this.buS = s.buS; this.spT = s.spT; this.slMini = s.slMini; this.pin = s.pin; this.pinT = s.pinT; this.flS = s.flS; this.spin = s.spin; this.slopeI = s.slopeI; this.slopeEdge = s.slopeEdge; this.snapI = s.snapI;
    this.snapCx = s.snapCx; this.snapCy = s.snapCy; this.snapD = s.snapD; this.snapNo = s.snapNo; this.gI = s.gI; this.gMy = s.gMy; this.ringKeep = s.ringKeep;
    this.thrO = s.grounded ? undefined : s.thrO; this.boost = s.boost; this.dashAngle = s.dashAngle; this.dashDeg = s.dashDeg; this.dashTurn = s.dashTurn; this.swingPend = s.swingPend;
    this.modeIn = s.modeIn; this.bandT = s.bandT; this.portalY = s.portalY; this.freeMode = s.freeMode; this.hover = s.hover; this.upT = s.upT; this.ogLast = s.ogLast;
    this.lflip = s.lflip; this.obA = s.obA; this.obB = s.obB; this.obZ = s.obZ; this.obL = s.obL; this.obM = s.obM; this.camLo = s.camLo; this.dArm = s.dArm; this.waveDy = s.waveDy;
    this.fired = s.fired; this.tp = s.tp; this.off = s.off; this.offDone = s.offDone; this.lockAt = s.lockAt;
    this.mini = s.mini; this.tgt = s.tgt; this.tnext = s.tnext; this.pend = s.pend; this.stopped = s.stopped;
    this.nfire = s.nfire; this.fol = s.fol; this.paused = s.paused; this.psum = s.psum; this.ph = s.ph; this.pf = s.pf;
    this.yh = s.yh; this.afs = s.afs; this.rdH = s.rdH; this.scE = s.scE; this.scR = s.scR; this.it = s.it; this.lis = s.lis; this.evP = s.evP; this.evA = s.evA; this.cq = s.cq; this.d = s.d; this.hd = s.hd;
    this.ch = s.ch; this.crev = s.crev; this.cslRise = s.cslRise; this.cslY0 = s.cslY0; this.cslXe = s.cslXe; this.capT = s.capT; this.rotW = s.rotW; this.rollK = s.rollK; this.rollVy = s.rollVy; this.udC = s.udC; this.carT = s.carT; this.bdE = s.bdE; this.bdT = s.bdT; this.cslT = s.cslT; this.flC = s.flC; this.spL = s.spL; this.mpC = s.mpC; this.mpI = s.mpI; this.shS = s.shS; this.dnS = s.dnS; this.dnX = s.dnX; this.dnM = s.dnM; this.coT = s.coT; this.bpT = s.bpT; this.bpY = s.bpY; this.bpV = s.bpV; this.endI = s.endI; this.udS = s.udS; this.udX = s.udX; this.udL = s.udL;
    this.thrX = s.thrX; this.cslEdge = s.cslEdge; this.tpd = s.tpd; this.noCtl = s.noCtl; this.noCtl2 = s.noCtl2; this.unl = s.unl; this.gmod = s.gmod; this.gm2 = s.gm2; this.wcM = s.wcM; this.wcX = s.wcX; this.pfD = s.pfD; this.slog = s.slog; this.cin = s.cin;
    this.tHeld = s.tHeld; this.tpAt = s.tpAt; this.tpOut = s.tpOut; this.tpI = s.tpI; this.tpY0 = s.tpY0; this.tpX0 = s.tpX0; this.tpSx = s.tpSx; this.tpSy = s.tpSy; this.p2 = s.p2; this.dualReq = s.dualReq;
    this.dualBand = s.dualBand; this.dualY = s.dualY; this.dualPY = s.dualPY; this.dualFree = s.dualFree; this.soloY = s.soloY; this.soloFree = s.soloFree; this.slB = s.slB; this.slBn = s.slBn;
    this.fhArm = s.fhArm; this.gvS = s.gvS; this.gvT = s.gvT; this.bumpY = s.bumpY; this.spH = s.spH; this.najArm = s.najArm; this.najHold = s.najHold; this.najF = s.najF; this.padG = s.padG; this.fPend = s.fPend; this.hArm = s.hArm; this.popT = s.popT; this.popY = s.popY;
    this.wseg = s.wseg; this.dtN = s.dtN; this.dtI = s.dtI; this.dtX = s.dtX; this.dtY = s.dtY; this.coins = s.coins; this.fTick = s.fTick; this.fIds = s.fIds;
    this.tlis = s.tlis; this.tHeld2 = s.tHeld2; this.seqI = s.seqI; this.cnt = s.cnt; this.cntDone = s.cntDone; this.rin = s.rin;   // GDLM_ROOMS
    this.split = s.split; this.dir = s.dir; this.scam = s.scam; this.camT = s.camT; this.camC = s.camC;
    this.cyv = s.cyv; this.cyTo = s.cyTo; this.cyFrom = s.cyFrom; this.cyT = s.cyT; this.cyL = s.cyL; this.cyE = s.cyE; this.cxv = s.cxv; this.cxF = s.cxF; this.cxT = s.cxT; this.cxK = s.cxK;   // camFollow
    this.thr = s.thr;   // how fast a moved block pushed him up last tick (BLOCKTHROW)
    this._clr = s._clr;   // the solver's own: the room round a flyer
  }
  State.prototype = Object.prototype;   // a plain object to everybody else (deepEqual, JSON, for..in)
  function clone(s) { return new State(s); }
  const STATE_NUM = ["x", "y", "vy", "rot", "floorY", "ceilY"];
  // every field may hold anything from the start: V8 learns that here, once, not one mode change at a time in the middle of
  // a run (ANY_STATE is kept, or V8 throws what it learned away with it)
  // -- but for the fields that are always a number with a fraction: known as that, a write changes it in place; as "anything"
  // every write makes a new number object
  const ANY_STATE = new State({ used: [], x: 0.5, y: 0.5, vy: 0.5, rot: 0.5, floorY: 0.5, ceilY: 0.5 });
  for (const v of [1, 0.5, undefined, "", {}, 1]) for (const k in ANY_STATE) if (typeof v === "number" || !STATE_NUM.includes(k)) ANY_STATE[k] = v;
  State.any = ANY_STATE;

  // the static objects within 40 units of x. A world's columns never change after makeWorld, so the list for each
  // column span is built once (same order as before) and kept on the world; a copy only where nearDyn appends to it
  // the list is shared by every state that stands there: nobody writes to it (nearDyn copies it before adding to it). It carries
  // itself sorted by what step() asks (byKind), so no loop there walks the solids to find a portal
  const yCell = y => y > -90 ? Math.floor((y + 90) / 100) : 0;
  // a solid wholly inside a floor slope, its top under the slope's face all along, does not catch a player who falls past it with his foot
  // point over the slope: he drops on to the slope (Discolite 152803582 in GD, 2026-12-25, tick 10260: a robot at -15 past a 1.5 wide upright plank set in
  // the high end of a falling 2:1 slope; the sim stood him on the plank). MEASURED on that robot, the cube by the same rule. GDLM_SLOPEHIDES=0 = off
  const SLOPEHIDES = ENV.GDLM_SLOPEHIDES !== "0";
  // a ball rolling down two falling slopes in one line is not caught by the block under the first, whose top corner is where they meet (Crystal #5 36792656 in GD, 2026-12-28, 2355:
  // rolls on down the line; the sim held it on the block 45 ticks). GDLM_BALLJOINT=0 = held
  const BALLJOINT = ENV.GDLM_BALLJOINT !== "0";
  const fallJoint = (objs, b) => objs.some(q => q.kind === "slope" && !q.ceil && q.up < 0 && Math.abs(q.x1 - b.x1) < 0.5 && Math.abs(q.y0 - b.y1) < 0.5 &&
    objs.some(n => n.kind === "slope" && !n.ceil && n.up < 0 && n.rise === q.rise && Math.abs(n.x0 - b.x1) < 0.5 && Math.abs(n.y1 - b.y1) < 0.5));
  // nor is an upside-down ball by the block over the second of two ceiling slopes that come down in one line, its low corner where they meet (or up to 3 over it): it goes on up to the first (Cursed #3
  // 69487890 in GD, 2026-12-29, 10886-10902: a mini ball; ours lay flat a tick sooner, rode a tick less and was thrown 5.989, not 6.417). GDLM_UDJOINT=0 = held
  const UDJOINT = ENV.GDLM_UDJOINT !== "0";
  const ceilJoint = (objs, b) => objs.some(q => q.kind === "slope" && q.ceil && q.down > 0 && Math.abs(q.x1 - b.x0) < 0.5 && b.y0 - q.y0 > -0.5 && b.y0 - q.y0 < 3 &&
    objs.some(n => n.kind === "slope" && n.ceil && n.down > 0 && n.rise === q.rise && Math.abs(n.x0 - b.x0) < 0.5 && Math.abs(n.y1 - q.y0) < 0.5));
  // ... nor by a block over the low point where the ceiling slope he goes down meets one that climbs away, hidden behind both their faces (Thinking Space II 119544028 in GD, 2026-12-30, 12406: player 2,
  // a mini ball, rolls on; ours was set 2 under the line for a tick and counted its ride from new: -3.45 where GD throws it at -5.909 = 17 ticks of 24). ONE sighting. GDLM_VALLEYHIDE=0 = held
  const VALLEYHIDE = ENV.GDLM_VALLEYHIDE !== "0";
  const valleyHides = (objs, b, s, m) => VALLEYHIDE && m === "ball" && s.cslXe > b.x0 && b.x1 > s.cslXe + 0.5 && s.x < b.x0 && b.y0 >= s.cslY0 - 0.5 && b.y0 >= s.cslY0 + (s.cslXe - b.x0) * (s.cslRise || 1) - 0.5 &&
    objs.some(q => q.kind === "slope" && q.ceil && q.down < 0 && Math.abs(q.x0 - s.cslXe) < 0.5 && Math.abs(q.y0 - s.cslY0) < 0.5 && b.x1 <= q.x1 + 0.5 && b.y0 >= q.y0 + (b.x1 - q.x0) * q.rise - 0.5);
  function slopeCovers(objs, b, s, m, h) {
    if (s.grav === -1 && valleyHides(objs, b, s, m)) return true;
    if (UDJOINT && s.grav === -1 && m === "ball" && s.vy > 0 && ceilJoint(objs, b)) return true;
    if (s.grav === -1) return BEHINDSLOPE && s.cslXe !== undefined && !(s.udS && udPast(s) && b.x1 > s.udS.x1 + 0.5) && (m === "ball" || m === "cube" || m === "spider" || m === "robot" || UFOBEHIND && m === "ufo") && b.y0 >= s.cslY0 - 0.5 && (s.cslXe >= 0 ? b.x1 <= s.cslXe + 0.5 && s.x < b.x1 : b.x0 >= -s.cslXe - 0.5 && s.x > b.x0);
    if (s.dnS && m === "cube" && b.y1 <= s.dnS.y0 + 0.5 && b.x1 <= s.dnS.x1 + 0.5 && dnPast(s)) return true;   // the block under the slope does not hold him at the foot (DNEXT)
    if (BALLJOINT && m === "ball" && s.vy <= 0 && fallJoint(objs, b)) return true;
    return s.vy <= 0 && (m === "robot" || m === "cube") && (SLOPEHIDES && hiddenInSlope(objs, b, s, h) || BLOCKBEHIND && s.vy < 0 && behindRise(objs, b, s, h));
  }
  // a block whose top stands a step over the top of the slope he climbs takes him as soon as his box is in it: on the slope he has no speed of his own (Magic #2
  // 29416734 in GD, 2026-12-29, tick 13076: a mini robot on a 1:2 slope scaled to .8, the block after it 3 over its top: on the block 1 tick sooner than here,
  // and thrown off the slope from there the tick after). A block level with the slope's top does not (the launch off it).
  // Nor a line lying in the foot of a second slope that carries on from the first (19862531, 10393: a 1.5 thin one). GDLM_SLOPESTEP=0 = only once he has left the slope
  const SLOPESTEP = ENV.GDLM_SLOPESTEP !== "0";
  // A spider on a ceiling slope thrown down by a pad there is stopped the tick after by the block beside the slope, his head still in it: in GD he counts as on the slope for that tick, and who is on
  // a slope is landed whichever way he moves (World #1 83313115, 2027-01-01, 18720-18721: -9.600, then 391.250 = under the block, 0; 3 tries of 3). ONE place. GDLM_PADSLOPELAND=0 = he flies on
  const PADSLOPELAND = ENV.GDLM_PADSLOPELAND !== "0";
  // a mini ship whose box meets the tall side of a falling slope with its foot little under the peak is set on the peak, still, as on a block (Water #3 81764520 in GD, 2027-01-01, 27166: foot 5.5 under,
  // three tries; 13.9 under it is not, run18zr). GDLM_MINIPEAK=0 = it flies on
  // ... and the tall side of a ceiling slope climbing away is a wall to a ship's small box, as the floor slope's is (the same play, dead at 27167; the two slopes met in a point and ours flew through it).
  // The big ship there REASONED. GDLM_CEILSIDE=0 = it flies in
  const MINIPEAK = ENV.GDLM_MINIPEAK !== "0", CEILSIDE = ENV.GDLM_CEILSIDE !== "0";
  function shipTall(s, b, was, h, objs) {
    if (s.mode !== "ship" || s.grav !== 1 || !(s.x < b.x0)) return false;
    if (b.ceil) { if (!CEILSIDE || !(b.down < 0) || !ov(s.x - 4.5, s.x + 4.5 + 1e-4, s.y - 4.5, s.y + 4.5, b)) return false; s.dead = true; s.why = "slope"; s.killer = b.o; return true; }
    const deep = b.y1 - s.y + h; if (!MINIPEAK || !s.mini || was || !(b.up < 0) || !(s.vy <= 0) || !(s.x + h > b.x0) || !(deep > 0 && deep <= LAND) ||
      objs.some(q => q.kind === "slope" && !q.ceil && q.up > 0 && Math.abs(q.x1 - b.x0) < 3 && Math.abs(q.y1 - b.y1) < 3)) return false;   // a slope that climbs to the same peak: no bare side there (the same level, 14723 and 14833)
    s.y = b.y1 + h; s.vy = 0; s.grounded = true; return true;
  }
  function slopeStep(s, b, objs, was, h) {
    if (PADSLOPELAND && s.mode === "spider" && s.slT > 0 && s.grav === -1 && s.vy < -5 && s.y < b.y0 && s.y + h > b.y0 && s.y + h <= b.y0 + LAND) { s.cslXe = s.cslEdge = undefined; return true; }
    if (!SLOPESTEP || !was || !s.onSlope || s.grav !== 1 || s.act === "jump" || !(s.vy > 0)) return false;
    for (const q of objs) if (q.i === s.slopeI) {
      if (q.kind !== "slope" || q.ceil || !(q.up > 0) || b.y1 <= q.y1 + 0.5 || b.x0 < q.x0 || s.x >= b.x0 || s.y - h < b.y1 - LAND || objs.some(n => n.kind === "slope" && !n.ceil && n.up > 0 && Math.abs(n.x0 - q.x1) < 3 && Math.abs(n.y0 - q.y1) < 3)) return false;
      s.slopeEdge = true; s.slopeI = undefined; return true;   // thrown off the slope the tick after, from the block's top
    }
    return false;
  }
  // a cube falling is not caught by the corner of a block whose top lies under a rising slope that starts there, 2 lower (Fexty 25449475 in GD, 7042: feet
  // 5.8 under the block's top, box 1.2 over it; on the slope before it a tick later). A block only level with the end of the slope before it does catch
  // him (28179535, 2975; 27448202, 24285). GDLM_BLOCKBEHIND=0 = every block does
  const BLOCKBEHIND = ENV.GDLM_BLOCKBEHIND !== "0", RISELEVEL = ENV.GDLM_RISELEVEL !== "0";
  // ... nor by one between two slopes of one rising line, the first ending and the next starting at its top corner: he drops on to the first (Abyss of Darkness 49896559 in GD, 2026-12-27, tick 6627),
  // nor by a thin post there (25706351, 13081). With no slope before it the block catches him (38655495, 4038). GDLM_RISELEVEL=0 = it catches him there too
  function behindRise(objs, b, s, h) {
    if (s.x >= b.x0) return false;
    let on = false, to = false;
    for (const q of objs.byKind ? objs.byKind.body : objs) { if (q.kind !== "slope" || q.ceil || !(q.up > 0)) continue;
      if (Math.abs(q.x0 - b.x0) < 3 && Math.abs(q.y0 - b.y1) < 3) { if (q.y0 < b.y1 - 0.5) return true; if (q.y0 < b.y1 + 0.1) on = true; }
      else if (Math.abs(q.x1 - b.x0) < 3 && Math.abs(q.y1 - b.y1) < 0.6) to = true; }
    return RISELEVEL && on && (to || b.x1 - b.x0 < 3);
  }
  // "inside" to a tenth of a unit: planks are set flush with the slope's high end (151267978 in GD, 2026-12-26, tick 9152: a plank .05 out of a falling
  // slope's side, its top level with the slope's: a robot at -10.6 fell past it and landed on the slope 3 ticks later). GDLM_PLANKSLACK=0 = strictly
  // ... and its corner may stand up to a unit out of the slope's face there (.73 on that plank)
  const PLANKSLACK = +(ENV.GDLM_PLANKSLACK || 0.1), PLANKPOKE = PLANKSLACK ? 1 : 0;
  function hiddenInSlope(objs, b, s, h) {
    for (const q of objs.byKind ? objs.byKind.body : objs) {
      if (q.kind !== "slope" || q.ceil || b.x0 < q.x0 - PLANKSLACK || b.x1 > q.x1 + PLANKSLACK || b.y1 >= q.y1 + PLANKSLACK || b.y1 <= q.y0 + 1 || (q.up < 0 ? s.x - h * Math.tan(Math.atan(q.rise) / 2) < q.x0 : s.x + h * Math.tan(Math.atan(q.rise) / 2) > q.x1)) continue;
      if (b.y1 < q.y1 - (q.up < 0 ? b.x1 - q.x0 : q.x1 - b.x0) * q.rise + PLANKPOKE) return true;
    }
    return false;
  }

  // xs = the x whose section counts: step() moves first and collides after, so the tick that carries the player over a section's line already
  // tests from the new one (Discolite 152803582 in GD, 2026-12-25, tick 7749). GDLM_SECAFTER=0 = the section he set off from
  const SECAFTER = ENV.GDLM_SECAFTER !== "0";
  function near(w, x, y, xs = x) {
    const c0 = Math.floor((x - 40) / 30), c1 = Math.floor((x + 40) / 30);
    // with section limits (secLo / secHi: whole 100-unit sections) the list also depends on the player's section
    const memo = w._near || (w._near = new Map()), key = w.secCull ? (c0 * 4 + (c1 - c0)) + "/" + Math.floor(xs / 100) : c0 * 4 + (c1 - c0);
    if (w.ySec && y !== undefined) return nearY(w, near(w, x, undefined, xs), yCell(y));
    let out = memo.get(key);
    if (!out) {
      out = []; const seen = new Set();
      for (let c = c0; c <= c1; c++) {
        const l = w.cols.get(c);
        if (l) for (const b of l) if (!seen.has(b)) { seen.add(b); out.push(b); }
      }
      if (w.secCull) out = out.filter(b => b.secLo === undefined || (xs >= b.secLo && xs < b.secHi));
      out.byKind = byKind(out);
      memo.set(key, out);
    }
    return out;
  }
  // near()'s list for a player in y cell c (a level with Y sections): one copy per cell, kept on the list
  function nearY(w, all, c) {
    const m = all.byCell || (all.byCell = new Map());
    let out = m.get(c);
    if (!out) {
      const y = c * 100 - 90 + 50;
      out = all.some(b => b.syLo !== undefined && (y < b.syLo || y >= b.syHi)) ? all.filter(b => b.syLo === undefined || (y >= b.syLo && y < b.syHi)) : all;
      if (out !== all) out.byKind = byKind(out);
      m.set(c, out);
    }
    return out;
  }
  // a list of objects in its own order, cut into what each loop of step() looks at: teleport portals; solids and slopes; the rest
  const REST_ORDER = ENV.GDLM_RESTORDER !== "0";
  function byKind(list) {
    const tp = [], body = [], rest = [];
    for (const b of list) {
      if (b.kind === "teleport") tp.push(b);
      if (b.kind === "solid" || b.kind === "slope") { body.push(b); if (b.coin) rest.push(b); } else rest.push(b);
    }
    // GD walks portals, pads and the like one 100-unit section after another, in object order (Deadlocked in GD, 2026-12-24, tick
    // 7273: a pad, then the gravity portal after it, so -16 halved to -8; this list came by 30-unit column, the wide portal
    // first). GDLM_RESTORDER=0 = by column
    if (REST_ORDER) rest.sort((a, b) => bySec(b, a));
    return { tp, body, rest };
  }
  const ov = (ax0, ax1, ay0, ay1, b) => ax0 < b.x1 && b.x0 < ax1 && ay0 < b.y1 && b.y0 < ay1;
  const FORCE_DT = 0.225;    // the force block's per-tick scale (FITTED, GLUNGUS probe 2655: force 2 in ball +0.270 a tick)
  // a hazard's box only touched kills, as an orb's is taken (cocos2d's intersectsRect): a ball rolling with its top exactly at a saw's lowest
  // edge, y 558, died on the tick its side got there (393159 in GD, 2026-12-25). GDLM_HAZEDGE=0 = they must overlap
  const HAZEDGE = ENV.GDLM_HAZEDGE !== "0";
  const touchingEdge = (s, b) => { const k = halfOf(s); return s.x - k <= b.x1 && b.x0 <= s.x + k && s.y - k <= b.y1 && b.y0 <= s.y + k; };
  const touchLand = (s, b, k, m) => touching(s, b) || (F32Y && edgeLand(s, b, k, m));
  // a foot that comes down exactly on a block's face is on it: with GD's rounding (F32Y) it happens (13519 in GD, tick 16949: 135.0000, landed; upside down not seen: 83325036, 7880, is 0.0001 short of it)
  const edgeLand = (s, b, k, m) => b.kind === "solid" && m !== "wave" && s.vy * s.grav < 0 && s.x - k < b.x1 && b.x0 < s.x + k && s.grav === 1 && s.y - k === b.y1;
  // a saw's round hitbox against the player's box, or with "Fix Radius Collision" (kA39) against his half
  // BESIDE HIM A SAW REACHES LESS THAN ABOVE OR BELOW: where its middle is past his side GD measures to the CORNER of his box, level with him too, where the corner is half a box away; only one whose middle is
  // over or under him has its whole radius. So one smaller than his half does nothing from the side until its middle is at his edge. Our lab (tools/ladderlab/sawlab.js, saw 188, 12.6): from below 12.65 lives,
  // 12.55 dies; straight on at 15.79 from his middle he lives, at 14.49 he dies. Digital Descent 37456092 in GD, 2027-01-02, 26446 (four ticks inside by the round test, alive), Haunted Gauntlet #2 110398067
  // run18zb (1703) and Tidal Wave 86407629 run18bu (1706) the same. Without "Fix Radius Collision" only. GDLM_SAWCORNER=0 = round against the box on all sides
  const SAWCORNER = ENV.GDLM_SAWCORNER !== "0";
  const RNEGIN = ENV.GDLM_RNEGIN !== "0";
  const RNEGFIX = ENV.GDLM_RNEGFIX !== "0";
  function sawMet(w, s, b) {
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, hh = halfOf(s);
    // ... but one of a negative radius whose middle is inside his box kills (Tidal Wave 86407629 in GD, 2027-01-01, 25579: a 1703 at 0.4, 3.5 and 1.3 from a big wave's middle; the tick before, 5.9 and 1.1,
    // where any other saw of its size would have: alive). ONE sighting. GDLM_RNEGIN=0 = it does nothing there
    if (RNEGIN && b.rneg && Math.abs(cx - s.x) < hh && Math.abs(cy - s.y) < hh) return true;
    // ... and in a level with "Fix Radius Collision" it is an ordinary circle (Imagine a place 143563955 in GD, 2027-01-02, 16465: a 3611 at 2.577 above a UFO, 13.8 beside and 52.4 over his middle, dead). ONE sighting. GDLM_RNEGFIX=0 = it kills nobody there
    if (b.rneg && ((w.base || w).fixRadius ? !RNEGFIX : Math.abs(cx - s.x) <= hh || Math.abs(cy - s.y) <= hh)) return false;
    if ((w.base || w).fixRadius) { const ex = cx - s.x, ey = cy - s.y, rr = hh + b.r * SAW_RK + SAW_PAD; return ex * ex + ey * ey < rr * rr; }
    if (SAWCORNER) { const ex = Math.abs(cx - s.x) - hh, ey = Math.abs(cy - s.y) - hh; return ex <= 0 ? ey < b.r : ex < b.r && ey < b.r && ex * ex + ey * ey < b.r * b.r; }
    const dx = Math.max(Math.abs(cx - s.x) - hh, 0), dy = Math.max(Math.abs(cy - s.y) - hh, 0); return dx * dx + dy * dy < b.r * b.r;
  }
  const touching = (s, b) => { const k = halfOf(s); return ov(s.x - k, s.x + k, s.y - k, s.y + k, b); };
  // a portal turned off the grid is touched only through its turned box (GD tests a rotated object's oriented box): the
  // user's Deadlocked attempt, 2026-11-26, step 858: the wave flies over a cube portal turned 53 degrees (x 1139, y 87)
  // whose straight bounding box it grazes, and stays a wave. GDLM_PORTAL_OBB=0 = the bounding box
  const PORTAL_OBB = ENV.GDLM_PORTAL_OBB !== "0";
  // a pad whose edge the player's box just meets is taken, as a spike or a portal is: Acheron 73667628 in GD, 2026-12-28, tick 5891: a UFO stopped by a block's
  // underside at 165.003, a blue pad inside that block from 180.003 up: turned over there. GDLM_PADMEET=0 = only when they overlap
  const PADMEET = ENV.GDLM_PADMEET !== "0", padTouch = (s, b) => PADMEET && !b.obb ? touchingEdge(s, b) : touching(s, b);
  // a dashing cube is drawn at the dash's angle, and turns on unseen the way its gravity spins it: at the dash's end it shows that turn, and
  // spins on from there. SEEN in GD (2026-12-25, six dash ends in four levels): 3.75-4.0 degrees a tick, not the same each time: it goes by
  // drawn frames (DASHFRAME). Its tilt decides when the next turned orb is met (Dash, tick 9966). GDLM_DASHTURN=0 = eased to a quarter turn
  const DASHTURN = ENV.GDLM_DASHTURN !== "0";
  // an orb turned off the grid is touched by its turned box and the player's turned box, both ways (as hazards): the full
  // Hellgate's first GD run (2026-12-23) took three -45 degree dash orbs 5-9 ticks after the bounding-box test did, and died at
  // 96% on it. PHYSICS.md "Turned orbs". GDLM_ORB_OBB=0 = the bounding box
  const ORB_OBB = ENV.GDLM_ORB_OBB !== "0";
  // a cube that jumps off a slope climbing faster than the jump is pushed along the slope's line with its own jump speed, falling away by
  // gravity a tick at a time; the slope neither lands it nor launches it (27483789, tick 2906: a mini cube upside down at 2x under a slope
  // of 2 up per 1, jump -10.442 against the slope's -14.349, 19 ticks on the line, off it at -6.572). GDLM_JUMPPIN=0 = landed every tick
  const JUMPPIN = ENV.GDLM_JUMPPIN !== "0";
  // ... and a jump that leaves the slope at first, then slows to less than the line's own speed and is caught up by it, is pushed on by it and keeps its speed: no landing (Tidal
  // Wave 86407629 in GD, 2026-12-28, tick 6768: a mini cube upside down on a 45-degree ceiling slope at 4x, jump -11.123, caught at -10.259 three ticks later; a big one: UDCARRY; upright it lands: 25449475, 10280). GDLM_JUMPCAUGHT=0 = landed
  const JUMPCAUGHT = ENV.GDLM_JUMPCAUGHT !== "0";
  // a full-size robot's jump on a floor slope steeper than the jump the same: it goes up along the line at the jump's speed and leaves with that, no launch on top (Vertical Collab 2
  // 152895958 in GD, 2026-12-28, 12222-12229: 45 degrees at 3x, 7.861 on the line and off it; the sim threw it at 11.123). Mini and upside down UNMEASURED. GDLM_ROBOTPIN=0 = landed every tick
  const ROBOTPIN = ENV.GDLM_ROBOTPIN !== "0";
  const pinMode = m => m === "cube" || m === "ship" || (ROBOTPIN && m === "robot");
  // a green or blue orb's throw is rounded to 0.001 as it is given, as a jump's is, not only after the next tick's pull (Artificial Ascent 27122654 in GD, 2026-12-30, 29578: a mini ship
  // off a green orb -6.395, then -6.496 where the sim had -6.497; the 0.03 it grew to touched a portal, 30154). GDLM_ORBROUND=0 = after it
  const ORBROUND = ENV.GDLM_ORBROUND !== "0", orbRound = v => ORBROUND ? Math.round(v * 1000) / 1000 : v;
  const pinRobot = (s, sp, rAdd) => { s.pin = ROBOTPIN && rAdd && s.grav === 1 && s.onSlope && sp.yStart * 0.5 * MF(s) + rAdd < sp.x * s.slopeRise / 0.9 ? 2 : 0; };
  // the slope's share of a robot's jump is 0.4 of the jump itself at most (the same play, 12222: 7.861 = 0.7 of the full jump's 11.230, where a quarter of the launch would be 0.475
  // of it; the eight other robot jumps off slopes stay under 0.2). A cube's biggest seen is 0.351 (26897899, 2630), so its cap is UNMEASURED. GDLM_ROBOTCAP=0 = none
  const ROBOTCAP = ENV.GDLM_ROBOTCAP !== "0";
  // a mini robot's jump takes the same share, not made smaller with the jump, as the mini cube's (Magic #2 29416734 in GD, 2026-12-29, tick 14036: 4.920 = 0.8 x 0.5 x 10.620 + 0.672,
  // 20 ticks up a 1:2 slope at 0.5x). GDLM_MINIROBOTSLOPE=0 = none for a mini robot
  const MINIROBOTSLOPE = ENV.GDLM_MINIROBOTSLOPE !== "0";
  const robotShare = (s, sp, m) => { if (!ROBOTSLOPE || !s.onSlope || !(s.slopeRise > 0) || s.mini && !MINIROBOTSLOPE) return 0;
    const a = 0.25 * launchOff(s.slopeRise, rodeSp(s, sp), s.slT || 0, m); return ROBOTCAP ? Math.min(a, 0.2 * sp.yStart) : a; };
  // a cube still pinned to the line by its jump goes on to the slope's very end and off it at the jump's speed: the tip does not land it (Vertical Collab 2 152895958 in GD, 2026-12-28,
  // 15996-15998: a mini cube on a 2:1 slope, the button held; ours landed at the tip a unit early and jumped again). GDLM_PINTIP=0 = landed
  const PINTIP = ENV.GDLM_PINTIP !== "0";
  const pinTip = (s, b, h) => { const top = b.y1 + h; if (s.x + h * Math.tan(Math.atan(b.rise) / 2) > b.x1 && s.x - h < b.x1 && b.up > 0 && s.y < top && s.y > top - 3) { s.y = top; return true; } return false; };
  // a UFO that flapped on a rising slope and whose own step takes it over the slope's top is not held there: it flies on at the flap's speed, no launch (snow 137210453 in GD,
  // 2026-12-28, 7867: a 2:1 slope at 2x, 7.742, 1.2 over the top; ours held it at the top and threw it at 3.919). GDLM_UFOTOPOFF=0 = held
  const UFOTOPOFF = ENV.GDLM_UFOTOPOFF !== "0";
  // so is one that climbs the slope with the button held (Power #5 76421638 in GD, 2026-12-29, 9085: 0.305 over the top, on at 1.871). GDLM_UFOHELDOFF=0 = held at the top
  const UFOHELDOFF = ENV.GDLM_UFOHELDOFF !== "0";
  // ... unless the slope's own throw is faster: Death #2 43923301 in GD, 2026-12-29, 5359: 5.544 after 37 ticks at 4x, not 1.871 (Power #5's would have been 0.967). One that flapped has left the slope: no throw.
  // GDLM_UFOFASTER=0 = always its own speed
  const UFOFASTER = ENV.GDLM_UFOFASTER !== "0";
  const ufoTopOff = (s, b, h, yMoved, vyMoved, held) => { if (!UFOTOPOFF || !(yMoved - h > b.y1) || !(vyMoved > (held && UFOHELDOFF ? 0 : 2))) return false; s.y = yMoved; s.vy = UFOFASTER && vyMoved <= 2 ? Math.max(vyMoved, launchOff(b.rise, SPEEDS[s.sp], s.slT || 0, "ufo")) : vyMoved; s.grounded = s.onSlope = s.slopeEdge = false; return true; };
  const pinStep = s => { if (s.pin > 0) s.pin--; else if (s.grounded || s.dead || !pinMode(s.mode) || s.vy * s.grav <= 0) s.pin = 0; };
  // the wave meets a turned portal with its square TURNED along its flight (45 degrees, 63.4 mini; level when it slides): in GD
  // (probe plays 2026-12-12) Deadlocked's 2x portal at 41 degrees (tick 4282) and Fingerdash's 1x portals at 44 and 30 degrees
  // (ticks 14937, 15947) and its mini portal at 38 degrees (tick 14939) are taken a tick after / before the sim's upright
  // square took them; a turned square of half 4.65-4.85 fits all four (upright: none), but the ship portal at 46
  // degrees beside that 2x portal, taken the tick after it in GD (tick 4282, 2026-12-24), needs 4.87, and its next
  // tick (4283: the mini portal at 45 degrees with it, the same tick) 4.92, so 4.92; the mini wave at 63.4 degrees
  // needs 2.95-5.35 (Deadlocked's cube portal at 53 degrees, tick 848, replay 7) and under 2.98 (Fingerdash's 2x portal
  // at -39 degrees, tick 15411, 2026-12-24), so 4.92 x 0.6 = 2.952.
  // Since the wave's turn is known (WAVETURN, 2026-12-25) the plain halves 5 and 3 fit every one of them, and Theory of Everything 2
  // agrees longer with the game; 4.92 / 2.952 made up for a square turned at once. GDLM_WAVEPORTAL=old = the upright square of the wave's half
  const WAVE_PORTAL = ENV.GDLM_WAVEPORTAL !== "old";
  // a size portal taken this tick does not change the box the other portals of the tick meet: Fingerdash in GD (probe play
  // 2026-12-12, tick 18531) took a 1x portal beside a normal-size portal a tick after the sim, whose new normal box reached it
  // first. GDLM_PORTALSIZE=old = the new size at once
  const PORTAL_SIZE0 = ENV.GDLM_PORTALSIZE !== "old";
  // ...nor does a mode portal: Fingerdash in GD (probe play 2026-12-24, tick 17545), a spider meets a wave, a mini and a 1x portal
  // standing together and takes all three on one tick; the sim's wave, a third of the spider's width, took the other two 2 and 6 ticks
  // later. EITHER box counts (but for a wave turned cube or robot, WAVELAND: its own small box; Geometrical
  // Dominator's and Deadlocked's waves turned UFO and ship take the mini portal beside them by the new, bigger box), the old mode's and the new one's (Geometrical Dominator 19321, Deadlocked 4283: the old one alone took
  // portals late there). GDLM_PORTALMODE=old = the new mode's box only
  // (CUSTOMFIRST: a press goes to a toggle orb before any other; BALLPORTAL: a ball meets a turned portal with its box turned like it)
  const TOGGLEKEEP = ENV.GDLM_TOGGLEKEEP !== "0";
  // with kA40 on a FRESH press on a toggle orb is still there for an orb reached later as well (Cougar Ambush 145226559 in GD, 2026-12-29: pressed on the toggle orb at 12904, a spider
  // orb met at 12913 takes it). GDLM_FRESHKEEP=0 = only a press held from before
  const FRESHKEEP = ENV.GDLM_FRESHKEEP !== "0";
  const togKeeps = (w, s, inp) => (!inp.press || FRESHKEEP && (w.base || w).ringsAll) && CUSTOMFIRST !== 2 && TOGGLEKEEP && !(TOGGLEROBOT && s.mode === "robot");
  const CUSTOMFIRST = ENV.GDLM_CUSTOMFIRST === "0" ? 0 : ENV.GDLM_CUSTOMFIRST === "1" ? 2 : 1;
  const BALLPORTAL = ENV.GDLM_BALLPORTAL !== "old";
  const PORTAL_MODE0 = ENV.GDLM_PORTALMODE !== "old";
  // a cube in the air meets a turned portal with its own box turned as the cube is: Deadlocked's teleport at -46 degrees is taken a tick
  // later than the upright box has it, Dash's spider portal (turned by a trigger) is missed (both played in GD 2026-12-24,
  // knowledge/mains/gdruns). Open: a ball's spin (Deadlocked 8991: a flipped mini ball takes a 1x portal at 53 degrees 6 ticks later in
  // GD). GDLM_PORTALSPIN=0 = the cube's upright box
  const PORTAL_SPIN = ENV.GDLM_PORTALSPIN !== "0";
  const RAMPEND = ENV.GDLM_RAMPEND !== "0";   // spiderNow
  // edges in x are compared as GD's 32-bit numbers: a wave whose front is at 18589.59961 meets the speed portal built at 18615.1 - 25.5 (Tartarus 59075347 in GD, 2026-12-31, 13430). GDLM_EDGE32=0 = by 64 bits
  const EDGE32 = ENV.GDLM_EDGE32 !== "0" ? Math.fround : x => x;
  const PORTAL_EDGE = ENV.GDLM_PORTALEDGE !== "0";   // on since 2026-12-13: Forest #4 in GD (ladder starts lab) teleports up through a 747 met edge to edge; GDLM_PORTALEDGE=0 = off
  const SLOPEPUSH = ENV.GDLM_SLOPEPUSH !== "0";
  const WAVEPBOX = ENV.GDLM_WAVEPBOX !== "0";
  const WAVE_PK = +(ENV.GDLM_WAVEPK || (ENV.GDLM_WAVETURN === "0" ? 4.92 : 5)), WAVE_PKM = +(ENV.GDLM_WAVEPKM || (ENV.GDLM_WAVETURN === "0" ? 2.952 : 3)), FORCECIRCLE = ENV.GDLM_FORCECIRCLE !== "0";
  // fix-radius saws (kA39 on): GDLM_SAWPAD units added to half the player + the radius, GDLM_SAWRK a factor on the radius
  // (GLUNGUS run 7, 2026-12-17: GD killed a ship 62.55 from a 1.447-scaled 1705, 15 + 46.74 = 61.74 in the sim)
  const DYNFRAME = ENV.GDLM_DYNFRAME === "1";
  // 441 "spawn ordered": each trigger of the group starts its x distance from the first one later, at 1x speed (116662608 in GD, 2026-12-26, ticks
  // 493-690: a board tilts and sinks 6 under the cube, its way back 45 units on starts 34.66 ticks later, to 0.001; rounded it is 0.07 off). GDLM_SPAWNDELAY=0 = all at once
  const SPAWNDELAY = ENV.GDLM_SPAWNDELAY !== "0";
  const SPAWNORD = ENV.GDLM_SPAWNORD === "1", TOGORDER = ENV.GDLM_TOGORDER !== "0";
  // GDLM_ROOMS=1 (GLUNGUS minigame rooms, 2026-12-18; knowledge/levels/glungus_rooms.md): a spawn's delay (63) holds back
  // what its group does AT ONCE -- a teleport, a random pick, a pickup, an item compare, a further spawn -- until the delay is
  // up (the sim ran them the tick they were spawned: GLUNGUS's hub ran every room's teleports in one tick), and a toggle acts
  // the moment it fires, so later triggers of the same chain in the group it switched off do not fire (GD: toggleGroup
  // inside the spawn loop). Off: the old way.
  const ROOMS = ENV.GDLM_ROOMS === "1";
  // the count trigger (1611) in every level: Crimson Planet 45866767 in GD, 2026-12-29: 44 small coins on the way, at 42 the wall and the portals at its end go off, and the play runs
  // through to the end; without it he dies in the wall at 15666. GDLM_COUNTTRIG=0 = only with GDLM_ROOMS
  // A touch trigger (1595) that a stop trigger (1616) stopped switches nothing any more. Project Muse 31912642: each hold note has its own, stopped once the note is held; with the
  // old one still at work a press switched the kill zone twice at the second note, and no way got past it. From how the level is built, not yet seen in GD. GDLM_TOUCHSTOP=0 = it goes on
  const TOUCHSTOP = ENV.GDLM_TOUCHSTOP !== "0";
  const PRESSSPAWN = ENV.GDLM_PRESSSPAWN !== "0", PRESSNOW = ENV.GDLM_PRESSNOW !== "0", TOUCHP2 = ENV.GDLM_TOUCHP2 !== "0", TOUCHONCE = TOUCHP2 && ENV.GDLM_TOUCHONCE !== "0";
  const COUNTTRIG = ROOMS || ENV.GDLM_COUNTTRIG !== "0";
  // the options trigger's key 199 is player 2's button (1 = off, -1 = on again), as 165 is player 1's: Crystal drops 152750722 turns player 1
  // off before its dual portal, both off right after it and both on again; player 2 kept player 1's "off" for good here and could not jump.
  // UNMEASURED in GD. GDLM_CTL2=0 = player 2 starts with player 1's lock and 199 does nothing
  const CTL2 = ENV.GDLM_CTL2 !== "0";
  const INSTANT = new Set(["spawn", "tp", "arandom", "random", "pickup", "icount", "icmp", "iedit", "options", "end", "stop", "toggle", "ring", "gravmod", "warp", "seq"]);
  const FIRETRACE = ENV.GDLM_FIRETRACE ? ENV.GDLM_FIRETRACE.split(",").map(Number) : null;   // debug: every trigger fired in [from,to] ticks
  const SAW_PAD = +(ENV.GDLM_SAWPAD || 0), SAW_RK = ENV.GDLM_SAWRK ? +ENV.GDLM_SAWRK : 1;
  // a D block armed (1755), a floor or roof that a trigger moves faster than a unit a tick still carries the wave (Just Stuff Happening,
  // block 144: a row rising up to 2.8 a tick under a mini wave with a D block that follows it; the sim let the row overtake its centre
  // and killed it). UNMEASURED in GD: from the level's own design. GDLM_WAVELIFT=0 = it dies in the row
  const WAVELIFT = ENV.GDLM_WAVELIFT !== "0";
  // a teleport portal (747) that puts a player outside a flying band leaves him there: he is not pressed to its edge until he has been
  // inside it again. Rever Au Fond (108855943, block 319): 1015 up, a static camera 0.06 of a unit on brings the band after him;
  // keep it moving (152388952, block 17): out at the bottom of the view and in again over its top, a spider, whose fall then ends on the
  // next platform (pressed to the band's roof he fell short of it). UNMEASURED in GD: from the two designs. GDLM_TPBAND=0 = pressed
  // under the level's own ground he is not let off: two ticks after the portal he is back on it, as a cube is (Stalemate Redux 37398911 in GD, 14463: a mini ball put at -9 stands on the
  // ground and dies of the small spike there; the sim's flew on under the level). GDLM_TPGROUND=0 = free there too
  const TPGROUND = ENV.GDLM_TPGROUND !== "0";
  const TPBAND = ENV.GDLM_TPBAND !== "0";
  // a teleport trigger (3022) out of the band too: keep it moving 152388952 puts a wave 1500 over its band into a ship portal (x 16695); held to the roof it could never meet that; played in GD 2027-01-02 (run18cj, 11186): 2025.000, a ship there, and dead on our tick 423 later. GDLM_TRIGBAND=0 = pressed back
  const TRIGBAND = ENV.GDLM_TRIGBAND !== "0";
  const WAVELAND = ENV.GDLM_WAVELAND !== "0";   // a wave turning cube / robot over a block (waveLands)
  // a player made a ship this tick has no turn yet: it meets the other turned portals upright (37187779 in GD, 2026-12-25, tick 6578: a mini cube
  // turned 38 degrees meets a ship portal and a 1x portal turned 24 degrees at one spot, and has the 1x speed the same tick).
  // GDLM_SHIPFRESH=0 = with the turn it had before
  const SHIPFRESH = ENV.GDLM_SHIPFRESH !== "0";
  // ... and a turned hazard too (Bloodlust 42584142 in GD, 2026-12-29, 24995: a wave turned 12 degrees meets a ship portal and a thorn 15.00 over its middle on one tick, dead).
  // GDLM_FRESHSPIKE=0 = with the turn it had before
  const FRESHSPIKE = ENV.GDLM_FRESHSPIKE !== "0", spikeRot = s => s.mode === "wave" && !WAVEHAZ || FRESHSPIKE && s.mode === "ship" && s.mode0 !== undefined && s.mode0 !== "ship" ? 0 : s.rot;
  // FOR SEARCHES ONLY (off by default, no rule of GD): GDLM_ANYTURN=1 = a turned hazard kills player 2 as a ball at any turn of his that would reach it. GD's log has no turn for player 2
  // and ours is some degrees off after a dual portal (Astro 139882519, 11298), so a route found with it does not hang on that turn
  const ANYTURN = ENV.GDLM_ANYTURN === "1";
  function spikeMet(s, b) {
    if (!OBB_PLAYER) return obbHit(b, s.x, s.y, halfOf(s));
    if (ANYTURN && typeof DUAL_API.trigX === "number" && s.mode === "ball") { for (let a = 0; a < 90; a += 5) if (obbHit2(b, s.x, s.y, halfOf(s), a)) return true; return false; }
    return obbHit2(b, s.x, s.y, halfOf(s), spikeRot(s));
  }
  // a cube set on a slope this tick meets a turned portal where it was before the slope lifted it (104679338 in GD, 2026-12-26, tick 355: 1.0 lower,
  // 0.4 clear of a speed portal its lifted box is 0.04 into; it has the speed a tick later). GDLM_PORTALSLOPE=0 = at the lifted height
  const PORTALSLOPE = ENV.GDLM_PORTALSLOPE === undefined ? 1 : +ENV.GDLM_PORTALSLOPE; let movedY = 0;
  // a cube riding up a slope has no speed of its own in GD, the slope lifts it: portals see it where it was a tick ago (Grave #1 75214901 in GD, 2026-12-28, tick 202: a 0.5x portal
  // its lifted box is 0.64 into is taken a tick later). GDLM_SLOPESTILL=0 = with the simulation's own climbing speed
  // ... and at the top of the slope its climb does not carry him over the line for a portal either: a robot held level with the end of a 2:1 slope takes a 0.5x portal 3 over his head 4 ticks later, on the way up
  // from the slope's throw (Sakupen Egg 58002670 in GD, 2026-12-30, 12990). ONE sighting. GDLM_STILLTOP=0 = where the climb would have put him; GDLM_ROBOTSTILL=0 = both for the cube only
  const ROBOTSTILL = ENV.GDLM_ROBOTSTILL !== "0", STILLTOP = ENV.GDLM_STILLTOP !== "0";
  const SLOPESTILL = ENV.GDLM_SLOPESTILL !== "0", slopeStill = (w, s, on) => { stillW = w; stillY = SLOPESTILL && on && (s.mode === "cube" || ROBOTSTILL && s.mode === "robot") && s.act !== "jump" && s.prev && s.vy * s.grav > 0 ? s.prev[1] : null; };
  // ... one listed after the slope he rides (GD's walk: cell after cell, by number) sees him lifted: 34851342, 10040 (three plays)
  let stillY = null, stillW = null; const beforeSlope = (s, b) => { const i = s.slopeI, q = stillW.items.find(q => q.i === i) || (stillW.dyn || []).find(q => q.i === i); return !!q && (cellOf(b) - cellOf(q) || b.i - i) < 0; };
  // a cube on a climbing slope that a portal slows down stays on it (Grave #1 75214901 in GD, 2026-12-28, 204-207; the sim flew off with the faster climb). GD is off it for one tick there, 1.3 lower,
  // which is not in. ONE sighting. GDLM_SLOWRIDE=0 = flies off
  const SLOWRIDE = ENV.GDLM_SLOWRIDE !== "0", setSpeed = (s, sp) => { if (SLOWRIDE && s.mode === "cube" && s.onSlope && s.grounded && s.vy * s.grav > 0 && SPEEDS[sp].x < SPEEDS[s.sp].x) s.vy = q3(s.vy * SPEEDS[sp].x / SPEEDS[s.sp].x); s.sp = sp; };
  const LEANBOX = ENV.GDLM_LEANBOX !== "0" && ENV.GDLM_LEAN !== "0";   // a leaning robot or spider (LEAN) meets turned portals and pads with its leaning box
  // ... and so does every other mode a wave turns into (Sakupen Hell 23262780 in GD, 4652: a size portal 1.5 behind the UFO portal a tick later). A turned portal is met with the new box: level 19 at 19321, 18025697 at 6113. GDLM_WAVEOUT=0 = cube and robot only
  // a cube a portal turned into a ship meets the other turned portals of that tick as the ship, flat, not with the turn the cube had (Bloodbath 10565740 in GD, 2026-12-28, 9728: a
  // speed portal the cube's corner is 0.55 in is taken three ticks later). GDLM_CUBESHIP=0 = either counts
  const CUBESHIP = ENV.GDLM_CUBESHIP !== "0";
  const WAVEOUT = ENV.GDLM_WAVEOUT !== "0";
  const PORTALLIFT = ENV.GDLM_PORTALLIFT !== "0", PORTALLIFT_MIN = +(ENV.GDLM_LIFTMIN || 0.01);
  // every mode, up or down: GD meets the portals before the blocks and slopes put him anywhere (Athanatos 75455747 in GD, 2026-12-27, tick 11769: a mini ship pushed 3.3 down by a
  // ceiling slope is in a wave portal only the tick after). GDLM_PORTALMOVED=0 = only a cube lifted
  // ... also by the few hundredths his gravity moves him into what he stands on: an upside-down mini cube under a block at 496, level with a 3x portal's edge to the hundredth, has it only after a block 0.5 lower
  // has pushed him down (Firework 75206202 in GD, 2027-01-01, 13695-13697). GDLM_LIFTMIN=0.5 = only from half a unit on
  // ... not by a flying band's own edge, which holds him before he meets anything (Water #3 81764520 in GD, 33572: a flipped ship on the roof, level with a size portal's edge, is made mini), nor by the level's ground (62995779, tick 1)
  // ... however fast he moves into it: a mini wave gliding along the band's floor, 3.9 a tick into it, 2.6 of its box in a size portal, is made big at once (Digital Descent 37456092 in GD, 2027-01-01, 11097; ours when it left the floor, 7 ticks later). ONE sighting; other modes by the same reason. GDLM_EDGELIFT=0 = where his own step took him
  const EDGELIFT = ENV.GDLM_EDGELIFT !== "0" ? 30 : 0.5;
  const liftMin = s => { if (PORTALLIFT_MIN >= 0.5) return 0.5; const h = halfOf(s); if (!FLY[s.mode]) return Math.abs(s.y - h) < 0.01 ? 0.5 : PORTALLIFT_MIN; const k = s.mode === "wave" && EDGELIFT > 1 ? s.mini ? 6 : 10 : h; return Math.abs(s.y + k - s.ceilY) < 0.01 || Math.abs(s.y - k - s.floorY) < 0.01 ? EDGELIFT : PORTALLIFT_MIN; };
  const PORTALMOVED = ENV.GDLM_PORTALMOVED !== "0";
  // ... those in the slope's own 100-unit column or before it; one in a later column sees him where the slope has put him (Death #2 43923301 in GD, 2026-12-29, 5286: a UFO pushed 3.9
  // down is in a 4x portal of the next column at once; Athanatos's portal and Fexty's, 25449475 at 4276, share the slope's). GDLM_PUSHCELL=0 = every one before it
  const PUSHCELL = ENV.GDLM_PUSHCELL !== "0";
  // ... and a wave a floor slope lifts the same (GRIEF 149992717 in GD, 2026-12-30, 28450: a mini one 0.44 into a 4x portal of the next column has the speed at once, not four ticks later). ONE
  // sighting; other modes on a floor slope UNMEASURED. GDLM_WAVEPUSH=0 = where he was before
  const WAVEPUSH = ENV.GDLM_WAVEPUSH !== "0", liftedW = (s, b) => { if (s.mode !== "wave" || !s.onSlope || s.y <= movedY || !stillW) return false; const h = halfOf(s);
    const q = near(stillW, s.x).find(q => q.kind === "slope" && !q.ceil && q.up > 0 && s.x + h > q.x0 && s.x - h < q.x1 && s.y + h > q.y0 && s.y - h < q.y1 + 1); return !!q && secOf(b) > secOf(q); };
  // ... an upside-down ball a rising floor slope pushes up (BALLUP) the same, and there a portal of the same column but a later row of sections (100 high) is met after the push as well
  // (Rever Au Fond 108855943 in GD, 2027-01-01, 9346: 1.8 into a 1x portal once pushed, the speed from the next tick on; ours a tick later). ONE sighting. GDLM_BALLPUSHED=0 = where he was before
  const modeWas = {};   // the last mode portal taken: whose, when, from what mode and at what speed
  let pushSlope = null; const BALLPUSHED = ENV.GDLM_BALLPUSHED !== "0", pushedB = (s, b) => { const q = pushSlope; return s.mode === "ball" && s.grav === -1 && s.buT === s.tick && s.y > movedY && !!q && (secOf(b) - secOf(q) || yCell((b.y0 + b.y1) / 2) - yCell((q.y0 + q.y1) / 2)) > 0; };
  // ... and one a falling ceiling slope pushes down without carrying him (pushDown): a 3x-to-slower portal of the next column has him on the tick the push brings him into it (Digital Descent 37456092
  // in GD, 2027-01-02, 16204: a mini cube 0.95 in once pushed, 1.6 over it before; ours a tick later). ONE sighting. GDLM_DOWNCELL=0 = where he was before
  const DOWNCELL = ENV.GDLM_DOWNCELL !== "0"; let downB = null, downS = null, downT = -1;
  const afterPush = (s, b) => { if (DOWNCELL && downS === s && downT === s.tick && s.y < movedY && secOf(b) > secOf(downB)) return true; if (WAVEPUSH && liftedW(s, b) || BALLPUSHED && pushedB(s, b)) return true; if (!PUSHCELL || s.cslXe === undefined || !stillW || s.y >= movedY) return false;
    const on = q => q.kind === "slope" && q.ceil && Math.abs((s.cslXe >= 0 ? q.x1 : -q.x0) - s.cslXe) < 0.01 && Math.abs(q.y0 - s.cslY0) < 0.01;
    const q = near(stillW, s.x).find(on); return !!q && secOf(b) > secOf(q); };
  // ... so one on a slope is turned over by a gravity portal first and then meets the slope as he is now (28794068 in GD, tick 6494: vy -2 at once, not 0)
  // ... a flipped UFO a climbing floor slope pushes up, turned the right way by the portal, rides that slope on from there: his halved speed kept, held level with its top, thrown off it the tick after for the
  // whole time he rode (Force #3 110772842 in GD, 2026-12-30, 16845: 2.021 at the top, then 10.267 off 45 degrees). ONE sighting. GDLM_TURNRIDE=0 = stopped, no throw
  const TURNRIDE = ENV.GDLM_TURNRIDE !== "0"; let turnedS = null, turnedT = -1;
  const turnRide = (s, body, g0) => { if (!TURNRIDE || s.mode !== "ufo" || g0 !== -1 || s.grav !== 1 || !(s.cslXe > 0)) return false;
    const q = body.find(q => q.kind === "slope" && !q.ceil && q.up > 0 && q.x1 === s.cslXe && Math.abs(q.y1 + s.cslY0) < 0.5); if (!q) return false;
    const h = halfOf(s), f = s.x + h * Math.tan(Math.atan(q.rise) / 2); s.y = h + Math.min(q.y1, q.y1 - (q.x1 - f) * q.rise); s.slopeEdge = f > q.x1; s.onSlope = true; s.slopeRise = q.rise; s.slopeI = q.i; s.cslXe = s.cslEdge = undefined; turnedS = s; turnedT = s.tick; return true; };
  // a UFO that has just grown into a ceiling slope is set under its line at once, however fast it falls, its speed kept (Sakupen Egg 58002670 in GD, 2026-12-30, 8871: 6.7 down, -2.389; one of its own size that
  // falls faster than the slope is left alone). ONE sighting. GDLM_GROWNUNDER=0 = left alone too
  const GROWNUNDER = ENV.GDLM_GROWNUNDER !== "0";
  const grownUnder = (s, m, b, h, bot) => { if (!GROWNUNDER || m !== "ufo" || s.grav !== 1 || !(b.down > 0) || s.vy >= 0 || s.y + h <= bot || s.y + h > bot + C.SNAP + 2) return false; s.y = bot - h; return true; };
  const turnsFirst = (s, rest, body) => { for (const b of rest) if (b.kind === "gravity" && !s.used.includes(b.i) && touchingP(s, b)) { const g0 = s.grav; s.used.push(b.i); gravityPortal(s, b); if (!turnRide(s, body, g0) && s.vy * s.grav > 0) s.vy = -1e-3 * s.grav; } };
  // GD takes his box anew for each cell (100 units) of its walk: what is in a cell after the mode portal's is met with the new mode's box, what is in the same cell with the old one's.
  const MODECELL = +(ENV.GDLM_MODECELL === undefined ? 1 : ENV.GDLM_MODECELL), cellOf = b => secOf(b) * 1000 + (b.yc || 0);
  // ... a turned portal in the same cell: the upright boxes are asked with the old box, the turned ones with the new. Thinking Space II 119544028 in GD, 2026-12-29, 3804: a mini wave made a ball
  // 5.1 over a 0.5x portal's upright box (its half is 3) takes it a tick later; 18025697 at 6111 and level 19 at 19321, the wave deep in the upright box, on the same tick. GDLM_EARLYCELL=0 = the new box for both
  const EARLYCELL = ENV.GDLM_EARLYCELL !== "0";
  const oldBox = (s, b) => { const m = s.mode, z = s.mini; s.mode = s.mode0; if (s.mini0 !== undefined) s.mini = s.mini0; const r = touching(s, b); s.mode = m; s.mini = z; return r; };
  // ... and the same for a size portal: a spike in its cell, met after it, still meets the box he came with (Vertical Collab 2 152895958 in GD, 2026-12-28, tick 2109: a full-size cube,
  // the spike 0.2 deep in it, turned mini on that very tick, dies). Saws and turned spikes UNMEASURED. GDLM_SIZECELL=0 = the new size at once
  const SIZECELL = ENV.GDLM_SIZECELL !== "0";
  const oldSize = (s, b, h, z, hit) => !SIZECELL || b.r || b.obb || h === halfOf(s) || cellOf(z) !== cellOf(b) ? hit : s.x - h <= b.x1 && b.x0 <= s.x + h && s.y - h <= b.y1 && b.y0 <= s.y + h;
  const laterCell = (s, b) => s.mpC !== undefined && Math.floor(s.mpC / 1e8) === s.tick && cellOf(b) > s.mpC % 1e8;
  // a held button takes an orb the walk meets after the portal that ended the wave (ship) on that very tick, with the new mode's throw (Abyss of Darkness 49896559 in GD, 2026-12-27,
  // tick 6825: a black orb, 15 at once). ONE sighting. GDLM_PORTALORB=0 = a tick later
  const PORTALORB = ENV.GDLM_PORTALORB !== "0";
  // ... one in the portal's own cell only when the box he came with reaches it: a wave made a cube 0.6 under a yellow orb takes it a tick later (Force #3 110772842 in GD, 2026-12-29,
  // 7323). GDLM_ORBCELL=0 = the new box
  const ORBCELL = ENV.GDLM_ORBCELL !== "0";
  const portalOrb = (s, b) => { if (!PORTALORB || Math.floor(s.mpC / 1e8) !== s.tick || FLY[s.mode]) return false; const c = cellOf(b), p = s.mpC % 1e8; return c > p || c === p && b.i > s.mpI && (!ORBCELL || s.mode0 === undefined || oldBox(s, b)); };
  const touchingP = (s, b) => {
    if (MODECELL && s.mode0 !== undefined && s.mode0 !== s.mode && (MODECELL === 2 || s.mode0 === "wave") && s.mpC !== undefined && Math.floor(s.mpC / 1e8) === s.tick) {
      const m = s.mode, m0 = s.mode0; if (cellOf(b) > s.mpC % 1e8) s.mode0 = m; else if (MODECELL === 2) { s.mode = s.mode0; } else return (!EARLYCELL || !b.obb || oldBox(s, b)) && touchingP0(s, b);
      const r = touchingP0(s, b); s.mode = m; s.mode0 = m0; return r; }
    return touchingP0(s, b); };
  // a swing tilts along its flight as the ship does, 0.0375 of the way a tick, level on entry, and meets turned portals by that box (Force #3 110772842 in GD, 21270-21276: 25.19 to 23.34 degrees, a
  // size portal at 45 a tick later than upright; 151247337, 1812: 0 to -1.856). GDLM_SWINGLEAN=0 = the cube's turn, and upright at portals
  const SWINGLEAN = ENV.GDLM_SWINGLEAN !== "0";
  // ... both tests, the plain boxes too, not only the turned ones (Tartarus 59075347 in GD, 2026-12-30, 6782: an upside-down mini UFO sliding down a ceiling slope, 0.21 over a size portal turned 14 degrees
  // where its own flight had taken it, has it a tick later). GDLM_UFOOWNBOX=0 = the plain boxes where the slope put it
  const UFOOWNBOX = ENV.GDLM_UFOOWNBOX !== "0", ownTouch = (s, b) => { if (!(UFOOWNBOX && UFOMOVED && s.mode === "ufo" && s.cslXe !== undefined && !afterPush(s, b))) return touching(s, b); const y = s.y; s.y = movedY; const r = touching(s, b); s.y = y; return r; };
  // ... and a wave made a cube meets a turned portal behind the mode portal with its new box at once, as the ball does (27122654 in GD, 26106: cube and mini by two portals at 45 degrees in one tick; ours took
  // the mini one a tick later and was pushed 8.5 down by a slope between). ONE sighting. GDLM_TURNEDNEW=0 = with the wave's box
  const TURNEDNEW = ENV.GDLM_TURNEDNEW !== "0";
  const touchingP0 = (s, b) => {
    if (PORTAL_MODE0 && s.mode0 !== undefined && s.mode0 !== s.mode && !(CUBESHIP && s.mode0 === "cube" && s.mode === "ship" && b.obb)) { const m = s.mode; s.mode = s.mode0; const r = touchingP0(s, b); s.mode = m; if (r || WAVELAND && s.mode0 === "wave" && ((m === "cube" || m === "robot") && !(TURNEDNEW && b.obb && m === "cube") || WAVEOUT && !((b.o.rot || 0) % 90))) return r; }
    if (PORTAL_SIZE0 && s.mini0 !== undefined && s.mini0 !== s.mini && b.kind !== "size") { const m = s.mini; s.mini = s.mini0; const r = touchingP0(s, b); s.mini = m; return r; }
    if (stillY !== null && s.onSlope && s.grounded && touching(s, b) && beforeSlope(s, b)) { const y = s.y, k = stillY, mv = movedY; s.y = movedY = k; stillY = null; const r = touchingP0(s, b); s.y = y; stillY = k; movedY = mv; return r; }
    if (PORTALMOVED && !b.obb && !(STILLTOP && stillY !== null && s.onSlope && s.grounded && (movedY - s.y) * s.grav > 0) && Math.abs(s.y - movedY) > liftMin(s) && Math.abs(s.y - movedY) < 30 && !afterPush(s, b)) { const y = s.y; s.y = movedY; const r = touching(s, b); s.y = y; return r; }
    if (PORTALLIFT && !b.obb && s.mode === "cube" && s.grounded && s.y - movedY > liftMin(s) && s.y - movedY < 30) { const y = s.y; s.y = movedY; const r = touching(s, b); s.y = y; return r; }
    // GDLM_PORTALEDGE=1 (experiment, 2026-12-13): a portal touched edge to edge counts, as cocos2d's intersectsRect does
    // (Forest #4 starts on the ground over a 747 whose box ends exactly at y 0)
    if (PORTAL_EDGE && !b.obb) { const k = halfOf(s); if (EDGE32(s.x - k) <= EDGE32(b.x1) && EDGE32(b.x0) <= EDGE32(s.x + k) && s.y - k <= b.y1 && b.y0 <= s.y + k) return true; }
    if (PORTAL_SPIN && b.obb && (s.mode === "cube" || (LEANBOX && (s.mode === "robot" || s.mode === "spider")) || (s.mode === "ship" && SHIPTURN !== 1 && !(SHIPFRESH && s.mode0 !== undefined && s.mode0 !== "ship")) || (UFOLEAN && s.mode === "ufo" && (s.mode0 === undefined || s.mode0 === "ufo")) || (SWINGLEAN && s.mode === "swing" && (s.mode0 === undefined || s.mode0 === "swing"))) && s.rot) return ownTouch(s, b) && obbHit2(b, s.x, PORTALSLOPE && s.mode === "cube" && s.onSlope && (PORTALSLOPE === 2 || s.slT === undefined) || UFOMOVED && s.mode === "ufo" && s.cslXe !== undefined && !afterPush(s, b) ? movedY : s.y, halfOf(s), s.rot);
    // a ball rolls: its box's turn at a turned portal is not known here. Deadlocked in GD (probe play 2026-12-24, tick 8997): a mini ball
    // took a 1x speed portal turned 53 degrees with its centre 8.74 over the portal's long side, not at 9.85: half a ball, no corner
    // reaching out (an upright box would be 12.6). ONE sample. GDLM_BALLPORTAL=old = the upright box
    if (BALLPORTAL && s.mode === "ball" && PORTAL_OBB && b.obb) return touching(s, b) && obbHit2(b, s.x, s.y, halfOf(s), BALLSPIN ? s.rot : b.o.rot || 0);
    if (!(WAVE_PORTAL && s.mode === "wave" && s.vy && PORTAL_OBB && b.obb)) return touching(s, b) && (!PORTAL_OBB || !b.obb || obbHit2(b, s.x, s.y, halfOf(s), 0));
    const k = s.mini ? WAVE_PKM : WAVE_PK, rot = WAVETURN ? s.rot : (s.mini ? 63.435 : 45) * (s.vy * s.grav < 0 ? 1 : -1), e = k * (Math.abs(Math.cos(rot * Math.PI / 180)) + Math.abs(Math.sin(rot * Math.PI / 180)));
    // GD asks the two upright boxes first, the wave's own one unturned (3013070 in GD, tick 12188: a normal gravity portal turned one
    // degree taken two ticks after the wave's turned corner reached it). GDLM_WAVEPBOX=0 = the box round the turned square
    const f = WAVEPBOX ? k : e;
    return ov(s.x - f, s.x + f, s.y - f, s.y + f, b) && obbHit2(b, s.x, s.y, k, rot);
  };
  // a ship meets a pad where its own step took it, before a block under it puts it back on top or takes it along, and is thrown from there: Dreams
  // (141079854 in GD, 2026-12-25, tick 5960, riding a sinking block) a tick later, from 0.016 under the block's top line; PASSING BY (150599400, tick
  // 6908, landing) a pad level with the block's edge that the landed ship does not reach. GDLM_PADSHIP=0 = from the block's top
  // a button held out of a ship or wave takes an orb after the first tick's move in the new mode, not before it (Acheron 73667628 in GD, 9569: a ship made a mini cube
  // inside a blue orb; the sim threw it a gravity step early). GDLM_FLEWORB=0 = before it
  // the late jump of an upside-down cube off its ledge is over once a portal has turned it upright (Bicycle 120432 in GD, 12548: a press 9 ticks after the portal does
  // nothing; the sim jumped from the air). GDLM_OGPORTAL=0 = it goes on until the fall is fast
  const OGPORTAL = ENV.GDLM_OGPORTAL !== "0";
  // a black orb taken by a standing cube is a landing again: the held button's jump on the next tick has its full speed (Zodiac 52374843 in GD, 562: 10.62, the sim's
  // 10.408, and 2 lower 30 ticks on). GDLM_BLACKLAND=0 = it never left the ground
  const BLACKLAND = ENV.GDLM_BLACKLAND !== "0";
  // a ship held up against a ceiling slope that climbs away goes up along it at vy 0 instead of falling behind (Yatagarasu 28220417 in GD, 120 on: a 1:2 slope at
  // 1x). GDLM_SHIPSTICK=0 = it lets go and has to catch up from vy 0
  const SHIPSTICK = ENV.GDLM_SHIPSTICK !== "0";
  // ... and past the slope's high end while the middle of its tilted top is still under it (15 sin(angle) back): 6 past the end, 2 ticks (143 and 144 there)
  const shipPast = (s, b, h, m) => { if (!SHIPSTICK || m !== "ship" || s.grav !== 1 || !(b.down < 0) || s.cslXe !== -b.x0) return null;
    const c = Math.hypot(1, b.rise); return s.x > b.x1 && s.x - h * b.rise / c <= b.x1 ? b.y0 + b.rise * (s.x - b.x0) - h * (c - 1) : null; };
  // a gravity portal met before the teleport portal in GD's walk, and touched where he was before it, flips him on the teleport's tick, as speed, mode and size portals do
  // (Amethyst 119550490 in GD, 824). GDLM_TPGRAV=0 = the tick after
  const TPGRAV = ENV.GDLM_TPGRAV !== "0";
  // ... and a blue orb that turns a cube standing on a floor onto the block right over it: that is a landing as well (Acheron 73667628 in GD, 10231: 11.23). GDLM_BLUELAND=0 = not
  const BLUELAND = ENV.GDLM_BLUELAND !== "0";
  const FLEWORB = ENV.GDLM_FLEWORB !== "0";
  const UFOSLOPETURN = ENV.GDLM_UFOSLOPETURN !== "0", UFOTURN = [0.0603, 0.0772, 0.0939, 0.1105, 0.135];   // see turnOf
  // ... and a UFO a slope pushes (up a floor slope upside down, or down a ceiling) meets a turned portal where its own flight had taken it, as an upright one (GDLM_PORTALMOVED): Force #3 110772842 in GD, 2026-12-30, 16818:
  // a 4x portal turned -45 taken a tick later; its play before, 16819, fits both. ONE sighting. GDLM_UFOMOVED=0 = where the slope put it
  const UFOMOVED = ENV.GDLM_UFOMOVED !== "0";
  const UFOLEAN = ENV.GDLM_UFOLEAN !== "0";   // turnOf's lean of the UFO, met by turned portals and pads
  const PADSHIP = ENV.GDLM_PADSHIP !== "0";
  // a pad turned off the grid is met by its turned box and the player's, as a turned portal is (Spectral Mansion 151331147 in GD, 2026-12-25: a
  // yellow pad turned 2 degrees takes a falling mini cube on tick 4; the box around it a tick earlier). GDLM_PADOBB=0 = the box around it
  const PADOBB = ENV.GDLM_PADOBB !== "0";
  const padHit = (s, b) => !PADOBB || !b.obb || obbHit2(b, s.x, s.y, halfOf(s), s.mode === "cube" || s.mode === "ball" || s.mode === "ship" || (UFOLEAN && s.mode === "ufo") || (LEANBOX && (s.mode === "robot" || s.mode === "spider")) ? s.rot : 0);
  // Orbs: GD tests the player's box where it was at the end of the previous tick; for an orb turned
  // off the grid it asks the oriented boxes, the player's turned by its spin (gdsolver measured
  // both: GJBaseGameLayer::collisionCheckObjects). Upright orbs are a plain box test.
  // The wave keeps an unturned square of half 6.
  // a wave reaches an orb with its own 10 x 10 box: Lava #5 28677296 in GD, 2026-12-28, 17376: 5.16 off, not taken; Death #4 33244195, 10855: 4.98 off, taken. GDLM_WAVEORB=6 = the old box
  const ORBBOX = ENV.GDLM_ORBBOX !== "0", WAVEORB = +(ENV.GDLM_WAVEORB || 5);
  // an upright orb a trigger has turned is met by its turned box, not the box around it (Acid #2 127028328 in GD, 2026-12-29, 2269: a pink orb shaken to 2.5 degrees,   a corner
  // 0.2 off: taken a tick later). GDLM_ORBSPUN=0 = the box around it
  const ORBSPUN = ENV.GDLM_ORBSPUN !== "0", spun = b => ORBSPUN && b.obb && Math.abs(b.obb.s * b.obb.c) > 1e-6;
  const TOGGLEALL = ENV.GDLM_TOGGLEALL !== "0";
  function otherOrb(w, s, objs, takes, c) {
    if (c && CUSTOMFIRST === 2) return null;
    const b = ORBSEEN ? firstSeen(s, objs, takes, c) : objs.find(takes);
    if (!c || !b || (w.base || w).ringsAll || (UFOTOGGLE && (s.mode === "ufo" || s.mode === "robot" || SHIPTOGGLE && s.mode === "ship"))) return b;
    return TOGGLEALL && !/dash/i.test(b.d.act) ? b : null;
  }
  // ... and an orb turned off the grid by its turned box too, not only the box around it (GRIEF 149992717 in GD, 2026-12-29, 21246: a toggle orb at -135 degrees, in the corner
  // of the box around it and 10 off the orb itself: not taken, and the spike it switches off kills at 21293). GDLM_WAVEORBOBB=0 = the box around it alone
  const WAVEORBOBB = ENV.GDLM_WAVEORBOBB !== "0";
  // ... a mini wave by its own box of 6 x 6, turned the way it flies (Force #3 110772842 in GD, 2026-12-30, 20056: a pink dash orb turned 45 degrees, 3.81 off on the orb's own axis, pressed: not taken, and not on
  // the held button after it). ONE sample, and only just out (0.02); upright ones: MINIORBBOX below. GDLM_WAVEMINIORB=0 = 10 x 10 for turned ones too
  // an orb that follows the player's height (1814) is still a tick behind him when GD asks which orbs he touches: it is met where it was before this tick's step (the same press: GD's log has the orb at 768.544
  // with him at 763.744). GDLM_ORBLAG=0 = where the step has put it
  const ORBLAG = ENV.GDLM_ORBLAG !== "0";
  const lagOf = (w, s, b, was) => { let d = 0; for (const t of w.trig.pf) if (b.groups.includes(t.group)) for (const k in s.pfD) if (String(k) === String(t.k)) d += s.pfD[k][0] + (was ? s.pfD[k][1] : 0); return d; };
  const lagging = (w, s, b) => ORBLAG && b.dyn && s.pfD && w.trig && w.trig.pf;
  // ... and where he was still the wave a mode portal has since changed, by the wave's small box, not the new mode's: a mini wave passes 2.8 under a red orb, is a cube the tick after (then 0.7 under it), pressed on
  // the next: no orb (Digital Descent 37456092 in GD, 2027-01-01, 12472; ours threw him up). ONE sighting. GDLM_WAVEWAS=0 = by the new mode's box
  const WAVEWAS = ENV.GDLM_WAVEWAS !== "0";
  // a press let go on the tick a portal takes him out of the wave is over: the orb he then meets with the new mode's box does not get the one tick a release is otherwise given (RING_KEEP). Amethyst 119550490
  // in GD, 2027-01-02, play 380, 6422-6423: wave, UFO portal, a pink orb. ONE sighting; a gravity portal there changes nothing (116662608, 11681). GDLM_WAVEKEEP=0 = the orb is taken
  const WAVEKEEP = ENV.GDLM_WAVEKEEP !== "0", waveKept = (s, m) => WAVEKEEP && m !== "wave" && !!s.prev && s.prev[4] === true;
  const wasTouch = (s, b, p, y) => { const m = s.mode; if (!p[4] || m === "wave") return orbTouch(p[0], y, p[2], s, b); s.mode = "wave"; const r = orbTouch(p[0], y, p[2], s, b); s.mode = m; return r; };
  const prevOf = (s, x, y, rot) => [x, y, rot, s.prev ? s.prev[1] : y, WAVEWAS && s.mode === "wave"];   // where he was at the tick's start, for the next tick's orbs
  function takesOrb(w, s, b, resized, px0, py0, rot0, pp) {
    if (resized) return orbTouchOld(px0, py0, rot0, s, b) || orbTouchOld(pp[0], pp[1], pp[2], s, b);
    const lag = lagging(w, s, b);
    return orbTouch(px0, lag ? py0 + lagOf(w, s, b, false) : py0, rot0, s, b) || wasTouch(s, b, pp, lag ? pp[1] + lagOf(w, s, b, true) : pp[1]);
  }
  const WAVEMINIORB = ENV.GDLM_WAVEMINIORB !== "0";
  // ... and an upright orb with that 6 x 6 box as well: a blue one 3.0004 off, pressed: not taken (Thinking Space II 119544028 in GD, 2026-12-31, 14904), nor one 4.85 off (3742, nine plays); all taken in
  // the plays were within 3 (3 levels). The 4.78 above was a yellow orb, which does nothing to a wave. GDLM_MINIORBBOX=0 = 10 x 10
  const MINIORBBOX = ENV.GDLM_MINIORBBOX !== "0" ? 3 : 0;
  function orbTouch(px, py, rot, s, b) {
    if (s.mode === "wave" && MINIORBBOX && s.mini && !ov(px - MINIORBBOX, px + MINIORBBOX, py - MINIORBBOX, py + MINIORBBOX, b) && !((b.o.rot || 0) % 90) && !spun(b)) return false;
    if (s.mode === "wave") return ov(px - WAVEORB, px + WAVEORB, py - WAVEORB, py + WAVEORB, b) && (!WAVEORBOBB || !b.obb || !((b.o.rot || 0) % 90) && !spun(b) || (WAVEMINIORB && s.mini ? obbHit2(b, px, py, 3, s.vy < 0 ? -63.435 : 63.435) : obbHit2(b, px, py, WAVEORB, 0)));
    const k = halfOf(s), t = (rot || 0) * Math.PI / 180, c = Math.abs(Math.cos(t)), si = Math.abs(Math.sin(t));
    const hw = (b.x1 - b.x0) / 2, hh = (b.y1 - b.y0) / 2, dx = px - (b.x0 + b.x1) / 2, dy = py - (b.y0 + b.y1) / 2;
    // boxes that only touch count, as cocos2d's intersectsRect does (Base After Base in GD, 2026-12-24, tick 5568: a player's right side
    // exactly on an orb's left side, x 7251, took it; the sim a tick later). GDLM_ORBEDGE=0 = they must overlap
    // one a trigger may turn the same: the upright boxes first (WORLDWIDE 145352194 in GD, 2026-12-28, 710: a ball's turned box in it, its upright one 3.8 past: not taken)
    if (b.outer) return (!ORBBOX || px - k <= b.x1 && b.x0 <= px + k && py - k <= b.y1 && b.y0 <= py + k) && obbHit2(b, px, py, k, rot);
    if (!((b.o.rot || 0) % 90) && !spun(b)) return ORBEDGE ? px - k <= b.x1 && b.x0 <= px + k && py - k <= b.y1 && b.y0 <= py + k : ov(px - k, px + k, py - k, py + k, b);
    // GD first asks the upright box around it against the player's upright box (Firework 75206202, 2026-12-28, tick 1756: a ball whose turned box is 2 in, its upright one
    // 0.23 past it: not taken, two plays; pressed 8 ticks earlier: taken). GDLM_ORBBOX=0 = the turned boxes alone
    if (ORB_OBB && b.obb) return (!ORBBOX || px - k <= b.x1 && b.x0 <= px + k && py - k <= b.y1 && b.y0 <= py + k) && obbHit2(b, px, py, k, rot);
    const ext = k * (c + si);                         // the turned square on the world axes
    if (Math.abs(dx) >= hw + ext || Math.abs(dy) >= hh + ext) return false;
    const ct = Math.cos(t), st = Math.sin(t);         // the orb on the player's own axes
    const lx = dx * ct + dy * st, ly = -dx * st + dy * ct, oe = hw * c + hh * si;
    return Math.abs(lx) < k + oe && Math.abs(ly) < k + oe;
  }

  // a hazard turned off the grid, against the player's square: SAT on the box's two axes and the
  // world's (gdsolver measured that GD kills by the turned box, not the box around it: lv20 wave vs a
  // spike at -63 degrees, and a rig of spikes at 15/30/45/63)
  function obbHit(b, px, py, k) {
    const o = b.obb, dx = px - o.cx - (b.mx || 0), dy = py - o.cy - (b.my || 0);
    const r = k * (Math.abs(o.c) + Math.abs(o.s));
    const lx = dx * o.c + dy * o.s, ly = -dx * o.s + dy * o.c;
    if (Math.abs(lx) >= o.hw + r || Math.abs(ly) >= o.hh + r) return false;
    const ex = o.hw * Math.abs(o.c) + o.hh * Math.abs(o.s), ey = o.hw * Math.abs(o.s) + o.hh * Math.abs(o.c);
    return Math.abs(dx) < ex + k && Math.abs(dy) < ey + k;
  }

  // GD: a turned hazard (m_shouldUseOuterOb) kills only when the two oriented boxes overlap both ways (OBB2D::overlaps1Way on
  // each), the player's box turned by its own rotation (GJBaseGameLayer::checkCollisions' hazard pass, 2.2081 decompile)
  function obbHit2(b, px, py, k, rot) {
    const o = b.obb, cx = o.cx + (b.mx || 0), cy = o.cy + (b.my || 0);
    const t = -(rot || 0) * Math.PI / 180, pc = Math.cos(t), ps = Math.sin(t);
    const dx = px - cx, dy = py - cy;
    const axes = [[o.c, o.s], [-o.s, o.c], [pc, ps], [-ps, pc]];
    const A = [[o.c * o.hw, o.s * o.hw], [-o.s * o.hh, o.c * o.hh]], B = [[pc * k, ps * k], [-ps * k, pc * k]];
    for (const [ax, ay] of axes) {
      const ra = Math.abs(A[0][0] * ax + A[0][1] * ay) + Math.abs(A[1][0] * ax + A[1][1] * ay);
      const rb = Math.abs(B[0][0] * ax + B[0][1] * ay) + Math.abs(B[1][0] * ax + B[1][1] * ay);
      if (Math.abs(dx * ax + dy * ay) >= ra + rb) return false;
    }
    return true;
  }

  // slope surface height under the player (floor slopes only)
  // A floor slope under a player: the foot sits on the surface at the player's x + 15 tan(angle / 2) -- the lowest corner of
  // the box once GD turns it to the slope's angle (gdsolver measured 6.213 on a 45-degree and 3.541 on a 2:1 slope; GD's
  // collidedWithSlopeInternal: line under the centre + half / cos(angle), the same thing; the user's GDLM 52 probe log,
  // 2026-11-26: the climb starts 6.2 before the slope and tops out 6.2 before its end). The player rides the slope until
  // that point leaves the slope's x range (null past the top: the launch, see LAUNCH below). half given = the old corner
  // rule (a box corner at x +- half), still used by the wave's own tests. GDLM_SLOPE=old: the corner rule for everything.
  const SLOPE_OLD = typeof process !== "undefined" && process.env && process.env.GDLM_SLOPE === "old";
  const WAVE_SLIDE_OLD = typeof process !== "undefined" && process.env && process.env.GDLM_WAVE_SLIDE === "old";
  // ph = the player's half size for GD's rule (a mini cube: 9; MEASURED 2026-11-26, the auto beat lab's probe log, tick
  // 2482: a mini cube landing on a 45-degree slope sits 9 + 9 tan 22.5 over the line)
  function slopeTop(b, xc, half, ph) {
    const gd = half === undefined && !SLOPE_OLD;
    const k = half === undefined ? (gd ? (ph || 15) * Math.tan(Math.atan(b.rise) / 2) : 15) : half;
    if (b.up > 0) { const px = gd ? xc + k : Math.min(xc + k, b.x1); return px < b.x0 || px > b.x1 ? (px < b.x0 && !gd ? null : px < b.x0 ? b.y0 - (b.x0 - px) * b.rise : null) : b.y0 + (px - b.x0) * b.rise; }
    const px = gd ? xc - k : Math.max(xc - k, b.x0); return px > b.x1 || px < b.x0 ? (px > b.x1 && !gd ? null : px > b.x1 ? b.y0 - (px - b.x1) * b.rise : ENV.GDLM_DESC_TOP === "1" ? b.y1 : null) : b.y0 + (b.x1 - px) * b.rise;
  }
  // leaving a floor slope over its top launches the player like a pad (y moves with the old speed that tick, then vy is set):
  // gdsolver measured 7.405 for a 45-degree and 3.999 for a 2:1 slope at 1x (the GDLM 52 probe log: 7.405); other slopes
  // both 1x numbers are 0.25 x launchOff at its 0.4 floor (0.741, 0.400): GD adds a quarter of the slope launch. After a long ride a
  // cube would then get up to 1.85; no GD log has that jump yet, so only the ball (below) uses the full form
  // interpolated in the rise, other speeds scaled with x speed (UNMEASURED)
  const SPSLOPE = ENV.GDLM_SPSLOPE !== "0", BALLCARRY = ENV.GDLM_BALLCARRY !== "0", SLOPEKEY = ENV.GDLM_SLOPEKEY !== "0";
  const CEILHEAD = ENV.GDLM_CEILHEAD !== "0";
  // an upside-down ball thrown up past the foot of a rising floor slope, faster than the slope climbs, is lifted out of it the tick its box
  // meets the slope, onto h / cos(angle) over the slope's line carried on past its foot, and keeps its speed (28179535 in GD, 2026-12-25,
  // tick 12292: a mini ball, y 183.792 = the line at 171.064 + 9 x 1.414; the sim went by at 182.970). GDLM_HEADPUSH=0 = it goes by
  const HEADPUSH = ENV.GDLM_HEADPUSH !== "0";
  // ... not one whose middle is still under the slope's flat underside: that holds it like a block's (Spectral Mansion 151331147 in GD, 2026-12-28, 15420: a ball 6.3 deep, set at
  // 1335 - 15, vy 0; not one riding a ceiling slope down there, 86407629, 2844). GDLM_HEADUNDER=0 = lifted over it all the same
  const HEADUNDER = ENV.GDLM_HEADUNDER !== "0";
  // ... however deep, as long as its middle is under it (Astro 139882519 in GD, 2026-12-30, 11691: 10.74 deep, set 15 under; the deepest seen). GDLM_HEADDEEP=10 = up to 10, as at a block
  const HEADDEEP = +(ENV.GDLM_HEADDEEP || 15);
  // a trigger in a spawn loop fires as long as the level runs: GD has no count at which it stops. This is only our guard against a runaway loop, and 64 was too few (BIRTHDAY 152554545 in
  // GD, 2026-12-28, 9185: a saw circling on a loop of 138.65 ticks stood still in the simulation from 9100 on). GDLM_LOOPCAP=64 = as before
  const LOOPCAP = +(ENV.GDLM_LOOPCAP || 1024);
  // ... and no slope of thorns: that kills him there (Spectral Mansion, the next play, 15420: 3 over the foot; the lift had carried him 9 over the thorns). GDLM_THORNHEAD=0 = lifted
  const THORNHEAD = ENV.GDLM_THORNHEAD !== "0";
  // an upright cube jumping up past the foot of a rising floor slope, faster than the slope climbs, is lifted the same way: onto the line carried on past the foot, once his middle is over
  // the foot, his speed kept (Vertical Collab 2 152895958 in GD, 2026-12-28, 9346: 12.7 up, his box in the slope for three ticks before, the middle under the foot; Portal #3 93878047,
  // 16921: 1.06 on the first tick they touch). A mini one too (Power #5 76421638, 2026-12-29, 1950: 1.2 up at 9.13), but not while another slope carries him up, the tick before too (1817: 1.18 under that line, left alone). GDLM_MINIJUMPFOOT=0 = not; GDLM_JUMPFOOT=0 = he goes by
  const JUMPFOOT = ENV.GDLM_JUMPFOOT !== "0", MINIJUMPFOOT = ENV.GDLM_MINIJUMPFOOT !== "0";
  function jumpFoot(s, b, h, sp) {
    if (!JUMPFOOT || s.grav !== 1 || s.mini && (!MINIJUMPFOOT || (s.riseT === s.tick ? riseWas : s.riseT === s.tick - 1)) || s.onSlope || b.up <= 0 || s.x >= b.x0 || s.y < b.y0 || s.vy * 0.9 <= sp.x * b.rise || SPIKE_SLOPES.has(b.o.id)) return false;
    const y = b.y0 + (s.x - b.x0) * b.rise + h * Math.hypot(1, b.rise);
    if (s.y >= y) return false;
    s.y = y; if (s.vy < RISELAND && RISELAND > 4) { s.vy = sp.x * b.rise; s.grounded = s.onSlope = true; s.slopeRise = b.rise; s.slopeI = b.i; }
    return true;
  }
  function headPush(s, b, h, sp) {
    if (HEADUNDER && s.y < b.y0 || THORNHEAD && SPIKE_SLOPES.has(b.o.id)) return;
    const climb = sp.x * b.rise * b.up;
    if (!(s.vy > 0) || climb <= 0 || s.vy * 0.9 <= climb) return;
    const y = b.y0 + (s.x - b.x0) * b.rise + h * Math.hypot(1, b.rise);
    if (s.y < y) s.y = y;
  }
  // a ball that taps off a floor slope climbing faster than its tap is carried up along the line and keeps its tap's speed (Inferno #3 75603568 in GD,
  // 10069 to 10071: a mini ball on a 2:1 slope at 3x, on the very line it would have ridden, vy 3.712 and growing). GDLM_TAPSTAY=0 = it goes through
  // ... into a block over it, inner box and all, it dies (10072 and, in the next play, 10088: the ball flipped to the block's side, 7.7 deep, and is not
  // set on it). GDLM_CRUSH=0 = it lands on that block
  // a pad leaves a button pressed in the air before it as it is: still held, it takes the next orb (Erebus 31462941 in GD, 10708-10730: pressed in the air,
  // yellow pad at 10716, green orb at 10730). GDLM_PADPRESS=0 = the pad uses the press up
  const PADPRESS = ENV.GDLM_PADPRESS !== "0";
  // ... held level with the slope's low end for a tick, and the tick after thrown down with the slope's launch unless it falls faster already
  // (10464-10465: -5.827 for -1.032, the ride's 0.4; 114044570, 4432: -3.208 is past the 3.151 and stays). A ride over 9 ticks UNMEASURED
  // a cube standing under a flat ceiling goes on up the ceiling slope that climbs away from the flat's end as soon as its foot point is past the corner, though its
  // back still hangs on the flat (Erebus 31462941 in GD, 11898: mini, 2:1 at 3x, the flat a 1.5 thin line; a full block holds a mini cube to its end, Future demoness 9229228, 1020). GDLM_CEILRAMP=0 = the flat holds it to its end
  const CEILRAMP = ENV.GDLM_CEILRAMP !== "0" && (ENV.GDLM_CEILRAMP || "mini");
  const metRamp = (s, q, h) => { const d = s.x - SPEEDS[s.sp].x / 4 - q.x0; return d > 0 && d < h * Math.tan(Math.atan(q.rise) / 2); };   // his middle was under it a tick ago, its line still lower than the level (LEVELFIRST)
  const ceilRamp = (s, b, objs, h) => (CEILRAMP === "all" || (s.mini && b.y1 - b.y0 < 3)) && s.y < b.y0 && objs.some(q => q.kind === "slope" && q.ceil && q.down < 0 && Math.abs(q.x0 - b.x1) < 0.5 && Math.abs(q.y0 - b.y0) < 0.5 && (!LEVELFIRST || s.cslXe !== undefined || metRamp(s, q, h)) && s.x - h * Math.tan(Math.atan(q.rise) / 2) > q.x0);
  // a cube riding down a ceiling slope upside down that takes a gravity orb leaves with the slope's launch, and the slope keeps pushing it down its line while it falls
  // slower than that (Erebus 31462941 in GD, 11653-11656). GDLM_FLIPOFF=0 = the orb's own speed, through the slope
  const FLIPOFF = ENV.GDLM_FLIPOFF !== "0";
  const flipOff = (s, b, h, sp, rideT) => {
    const now = s.lflip && s.cslXe !== undefined, bot = Math.max(b.y0, b.y1 - b.rise * (s.x + h * Math.tan(Math.atan(b.rise) / 2) - b.x0));
    if (!now && s.flC !== s.tick - 1 || s.y + h <= bot || s.y + h > bot + C.SNAP + 2) return false;
    s.y = bot - h; s.flC = s.tick; if (now) s.vy = Math.min(s.vy, -launchOff(b.rise, sp, rideT, "cube")); return true;
  };
  // (pieces of the rules named in them, kept out of stepOne: V8 stops optimising it past a size)
  // a MINI wave flying down over a falling floor slope dies with its box's back corner over 1.4 deep in it (Athanatos 75455747 in GD, 2026-12-29, 12006: 2.05 past a 2:1 peak; Acheron 73667628,
  // 4627: 1.85; in every recorded play it lives up to 0.92 deep: the limit between is a guess). The big one's is PEAKCUT. GDLM_WAVEFALL=0 = it flies through
  // ... 1.27 deep is dead too, past a 45-degree slope's low end (Digital Descent 37456092 in GD, 2027-01-02, 23859): the limit, still a guess, is between 0.92 and that. GDLM_FALLCUT=1.4 = as before
  const FALLCUT = +(ENV.GDLM_FALLCUT || 1.1);
  const WAVEFALL = ENV.GDLM_WAVEFALL !== "0", WAVEFALLDYN = ENV.GDLM_WAVEFALLDYN !== "0"; // ... on a slope of a moved group too (Demon #4 27728679 in GD, 2026-12-29, 9135: 1.81 deep, 3.59 past a 2:1 peak). GDLM_WAVEFALLDYN=0 = only on still ones
  // ... the big one on a steep peak (2:1) with that peak in its box and its middle less than 5.71 straight across from the slope's line, the very limit PEAKCUT measured at 45 degrees (Digital Descent
  // 37456092 in GD, 2027-01-01, 10325: 5.04, dead). ONE death. GDLM_WAVEFALLBIG=0 = it flies through
  const WAVEFALLBIG = ENV.GDLM_WAVEFALLBIG !== "0";
  const waveFall = (s, b, h) => WAVEFALL && (s.mini || WAVEFALLBIG && b.rise > 1.2) && s.vy < 0 && !(s.dArm > 0) && b.up < 0 && (WAVEFALLDYN || !b.dyn) && s.x > b.x0 && s.x - h < b.x1 && s.y > b.y0 && (s.mini ? slopeTop(b, Math.max(s.x - h, b.x0), 0) - (s.y - h) > FALLCUT : s.x - h < b.x0 && s.y - h < b.y1 && s.y - b.y1 + (s.x - b.x0) * b.rise < 5.71 * Math.hypot(1, b.rise));
  // a big wave coming down onto a 45-degree peak just past it, less than 5.2 over the falling line, dies on the rising side it came over (Mystery #4 56026863 in GD, 2026-12-29, 13970:
  // 0.04 past, 3.49 over the line; none is that low and alive in the plays of 241 levels). GDLM_WAVECREST=0 = it flies on
  const WAVECREST = ENV.GDLM_WAVECREST !== "0";
  // ... less than 7, not 5.2 (Magic #4 39853981 in GD, 2026-12-30, 13546: 3.1 past, 6.67 over the line, one play. In the 316 plays with a big wave the lowest that flew on without a D
  // tile was 7.58 over). GDLM_CRESTLINE=0 = 5.2
  const CRESTLINE = ENV.GDLM_CRESTLINE === "0" ? 5.2 : 7;
  // ... with its box (half 5) under the peak less than 8.08 over the line (PEAKCUT's limit): dead at 7.61 and 8.06 (126113673, 21382; 59075347, 6562), alive at 8.50, 8.56, 8.59, 8.77, 8.79, 9.04 ... in ten plays (2027-01-01).
  // Tidal Wave 86407629 in GD, 14501: dead a tick sooner still, 5.96 over a slope its group had just moved; ours dies there a tick later. GDLM_CRESTBOX=0 = only by the line
  const CRESTBOX = ENV.GDLM_CRESTBOX !== "0";
  const waveCrest = (s, b) => WAVECREST && !s.mini && s.vy < 0 && !(s.dArm > 0) && b.up > 0 && !b.ceil && Math.abs(b.rise - 1) < 0.05 && s.x > b.x1 && s.x - 5 < b.x1 && s.y > b.y0 && (s.y - b.y1 + s.x - b.x1 < CRESTLINE || CRESTBOX && s.y - 5 < b.y1 && s.y - b.y1 + s.x - b.x1 < 8.08);
  const ufoDown = (s, b, m) => { if (m !== "ufo" || s.tick > s.udT + 1) { s.udX = undefined; return false; }
    s.udT = s.tick; if (s.udUp || s.vy > 0 && s.act !== "flap") return s.udUp = true;   // thrown up off it: that slope leaves him alone
    if (s.vy > 0 && s.act === "flap") { s.udX = undefined; return false; }
    s.y = s.udY - b.rise * (s.x - s.udX); s.vy = 0; return true; };
  const waveBack = (s, b, WSK) => { if (!waveCrest(s, b) && !waveFall(s, b, halfOf(s)) && !(WAVEBACK && s.vy < 0 && !(s.dArm > 0) && b.up > 0 && s.x > b.x1 && s.x - WSK < b.x1 && slopeTop(b, s.x - WSK, 0) - (s.y - WSK) > (s.mini ? WAVEBACK * (WAVEBACKMINI ? 0.6 : 1) : WAVEBACKBIG))) return false;
    s.dead = true; s.why = "slope"; s.killer = b.o; return true; };
  const slopeLeft = (s, b, WSK, m) => (m === "wave" ? waveBack(s, b, WSK) : s.udX !== undefined && b.up < 0 && b.rise === -s.slopeRise && ufoDown(s, b, m));
  // a block with a falling ceiling slope hung under it, both starting at the same place: a ship whose front comes to them is caught by the slope, on its line drawn on, not set under
  // the block (Chaos #3 26897899 in GD, 2026-12-28, 3324: y 380.19 = the 1:2 line, vy -2; the sim had 375). An upright full-size ship only. GDLM_HUNGSLOPE=0 = the block
  const HUNGSLOPE = ENV.GDLM_HUNGSLOPE !== "0";
  // an upside-down ship that a floor slope lifts under two blocks is set under the lower one, whichever it meets first (Thinking Space II 119544028 in GD, 2026-12-29, 10412: a thin line at
  // 325.27 and a block at 325.00 beside it: y 310.000). GDLM_STACKFLY=0 = under the one met last
  const STACKFLY = ENV.GDLM_STACKFLY !== "0";
  // held so between slope and block it is thrown every second tick, stopped by the block on the next; let go on a tick between, it only falls (the same play: thrown at 10414, 10416
  // ... 10424, off the slope at 10425: vy 0, then -0.086). The count from the first held tick is from this ONE sighting
  const stackFly = (s, m, h, body) => { if (STACKFLY && m === "ship" && s.grav === -1 && s.grounded && s.cslXe > 0 && s.cslY0 < 0) { if (s.sqE !== s.tick - 1) s.sqT = s.tick; s.sqE = s.tick; } if (STACKFLY && m === "ship" && s.grav === -1 && s.grounded && s.cslXe !== undefined) for (const b of body) if (b.kind === "solid" && !b.oneway && touching(s, b)) { const over = s.y + h - b.y0; if (over > 0 && over < 1) s.y = b.y0 - h; } };
  const hungUnder = (s, b, h, m, objs) => HUNGSLOPE && m === "ship" && s.grav === 1 && !s.mini && s.x < b.x0 && objs.some(q => q.kind === "slope" && q.ceil && q.down > 0 && Math.abs(q.y1 - b.y0) < 0.5 && Math.abs(q.x0 - b.x0) < 0.5
    && s.x + h * Math.tan(Math.atan(q.rise) / 2) < q.x0);
  // ... and the mirror: an upside-down ship coming down on a post on which a floor slope stands, both starting at the same place, is caught by the slope's line drawn on, half / cos(angle)
  // over it, vy 0, not set on the post (Gauntlet of Water #3 81764520 in GD, 2027-01-01, 18939-18940: mini, 155.142 and 157.091 on the 1:1 line; the sim had 159.000, the post's top, till
  // its foot point came to the slope). ONE sighting; the full-size one is taken the same way unseen. GDLM_POSTSLOPE=0 = on the post
  const POSTSLOPE = ENV.GDLM_POSTSLOPE !== "0";
  const postSlope = (s, b, h, m, objs) => { if (!(POSTSLOPE && m === "ship" && s.grav === -1 && s.x < b.x0)) return false;
    const q = objs.find(q => q.kind === "slope" && !q.ceil && q.up > 0 && Math.abs(q.y0 - b.y1) < 0.5 && Math.abs(q.x0 - b.x0) < 0.5 && s.x + h * Math.tan(Math.atan(q.rise) / 2) < q.x0); if (!q) return false;
    const y = q.y0 + (s.x - q.x0) * q.rise + h * Math.sqrt(1 + q.rise * q.rise); if (y < b.y1 + h && s.y < y) { s.y = y; s.vy = 0; } return y < b.y1 + h; };
  // ... a UFO is not caught by that floor slope at all while the ceiling slope carries him down, nor in the tick it throws him off its low end (Society 127323087 in GD, 2027-01-01, 6122-6130: two
  // parallel 2:1 slopes, 7.1 too close: he sinks 7.1 into the lower one, is thrown down at 1665, caught by it a tick later; the sim put him up on it at once). Parallel ones only: ONE sighting. GDLM_UFOTUNNEL=0 = caught
  const UFOTUNNEL = ENV.GDLM_UFOTUNNEL !== "0";
  // an upside-down wave that flies up past a little floor slope, a D block over it: left alone while its middle is under the slope's box, then set on the line, no higher than the slope's top + its half,
  // its own speed kept (Slaughterhouse 27690100 in GD, 2027-01-02, 9878-9879: a mini one, a 2:1 slope 12 high, 98.2 and then 113.771 = the top + 3; ours on the line a tick sooner, 2.78 higher). ONE
  // sighting; on the line and not past it UNMEASURED. GDLM_UDWAVEUP=0 = on the line at once
  const UDWAVEUP = ENV.GDLM_UDWAVEUP !== "0";
  const udWaveUp = (s, b, h, top, was) => { if (!UDWAVEUP || s.grav !== -1 || was || b.up < 0 || !(s.vy > 0)) return false; if (s.y < b.y0) return true;
    if (!(s.y - h < top && top + h > b.y1 + halfOf(s))) return false; s.y = Math.max(s.y, b.y1 + halfOf(s)); return true; };
  const tunnelDown = (s, b, h, top, was, m) => { if (m === "wave") return udWaveUp(s, b, h, top, was); if (m === "ufo") { if (!(UFOTUNNEL && s.grav === 1 && b.up < 0)) return false;
      if (was && s.slopeI === b.i && s.cslT === s.tick - 1 && s.cslXe === undefined && s.vy <= 0 && s.y - h >= top && s.y - h < top + 5) { s.y = top + h - 1e-6; return false; }   // ... and then held to it, as the ship
      if (!(s.cslXe > 0 && s.cslRise === b.rise && s.y - h < top)) return false; s.cslT = s.tick; s.onSlope = true; s.slopeEdge = false; s.slopeRise = -b.rise; s.slopeI = b.i; return true; } if (m !== "ship" || !(SHIPTUNNEL && s.grav === 1 && b.up < 0 && was && s.slopeI === b.i && s.cslT >= s.tick - 3 && s.cslXe === undefined && s.vy <= 0 && s.y - h >= top && s.y - h < top + 5)) return false;
    s.y = top + h; s.vy = 0; s.onSlope = true; return true; };
  const tunnelOn = (s, b) => { if (!(SHIPTUNNEL && s.grav === 1 && b.up < 0 && (s.cslXe !== undefined || s.cslT === s.tick - 1))) return false;
    s.onSlope = true; s.slopeEdge = false; s.slopeRise = b.rise * b.up; s.slopeI = b.i; if (s.cslXe !== undefined) s.cslT = s.tick; else s.vy = 0; return true; };
  // ... an upright one pushed down by a ceiling slope too (Fexty 25449475, 4277). GDLM_SHRINKUP=0 = upside down only
  const SHRINKUP = ENV.GDLM_SHRINKUP !== "0";
  // upside down the ride's ticks count as they are, without one more (Sonic Wave 26681070 in GD, 2026-12-28, 3341: -6.330 after 22 ticks; Fexty 25449475's second player, 4285; the
  // upright one there does take one more). GDLM_SHRINKTIME=0 = one more for both
  const SHRINKTIME = ENV.GDLM_SHRINKTIME !== "0";
  // an upright UFO as well, and the slope only pushes it on from there, its own speed kept (Crimson Planet 45866767 in GD, 2026-12-29, 10046-10052: a 2:1 one at 4x, -5.827 = the launch's 0.4
  // floor, the tick after the mini portal; the sim held it with vy 0 to the slope's end). GDLM_SHRINKUFO=0 = the ship only
  const SHRINKUFO = ENV.GDLM_SHRINKUFO !== "0";
  const shrunkOff = (s, m, sp, rideT, y) => { if (!(SHIPDEEP && (m === "ship" || SHRINKUFO && m === "ufo" && s.grav === 1) && s.mode === m && s.mini && (s.grav === -1 || SHRINKUP) && s.cslXe > 0 && !s.dead)) return false;
    s.vy = -launchOff(s.cslRise || 1, sp, rideT + (SHRINKTIME && s.grav === -1 ? 0 : 1), m); s.y = y; s.cslEdge = undefined; s.flC = -1; if (s.grav === 1 && s.vy < -7.529) s.boost = true; return true; };
  const shipSink = (s, inp) => inp.held ? Math.min(s.vy, -2) : 0;
  const flOff = s => { if (SHRINKUFO && s.mode === "ufo" && s.grav === 1 && s.vy < 0) return; if (s.vy >= 0 || s.grav === 1 || !(s.mode === "ship" || BALLTHROWN && s.mode === "ball" && s.vy < -5.05)) s.flC = undefined; };
  // an upside-down ball thrown off the low end of a ceiling slope is thrown for good: another slope at the same place does not hold him that tick, the next ones only push him on, he keeps
  // his own speed on them, and his next ride's ticks start there (Tidal Wave 86407629 in GD, 2026-12-26, ticks 2835-2849: -5.827 kept beside two rows of twin slopes, then -5.562 = 13
  // ticks; the sim's twins took turns and never let him go).
  // When he is held again (vy 0 from 2842, last -5.053) is read off that one ride: the speed is a guess, the place he is at the same either way. GDLM_BALLTHROWN=0 = caught again
  const BALLTHROWN = ENV.GDLM_BALLTHROWN !== "0";
  // ... and the slope whose low end threw it off (s.thrX: that end, a twin slope in the same place too) does not hold it by that end again, however slow it is: stopped by the floor under it, it falls up past the end from rest
  // (Cursed #3 69487890 in GD, 2026-12-30, 10928-10975; ours was held and thrown twice more, then set on the next slope 11 up). GDLM_THROWNONCE=0 = held again
  const THROWNONCE = ENV.GDLM_THROWNONCE !== "0", thrownBy = (s, b, edge) => THROWNONCE && edge && Math.abs(s.thrX - b.x1) < 1 && s.mode === "ball" && b.down > 0 || flapEnd(s, s.mode, b, edge);
  // ...and a mini ball flying away from a block at its head, its head within 10 of that side: Sakupen Hell 23262780 in GD, 2026-12-28, tick 9223, 0.3 of its small
  // box in a slab. GDLM_HEADPAST=0 = dead
  const HEADPAST = ENV.GDLM_HEADPAST !== "0";
  const upPast = (s, b, h) => HEADPAST && s.mode === "ball" && s.vy * s.grav < 0 && (s.grav === 1 ? s.y + h <= b.y0 + 10 : s.y - h >= b.y1 - 10) || MINIINNER && s.vy * s.grav > 0 && (s.grav === 1 ? s.y - h >= b.y1 - 10 : s.y + h <= b.y0 + 10);
  // a ship under a falling ceiling slope that a portal turns into a wave is off the slope the same tick, since a wave does not ride one: it keeps its own step and is thrown off with
  // the ship's launch (Athanatos 75455747 in GD, 2026-12-27, tick 11770: a mini one, 0.596 down, vy -4.734 = 0.4 of the 2:1 launch at 3x). The UFO by the same rule, UNMEASURED. GDLM_WAVEOFF=0 = pushed on
  const WAVEOFF = ENV.GDLM_WAVEOFF !== "0";
  const waveOff = (s, m, sp, rideT, y) => { if (!WAVEOFF || s.grav !== 1 || !(m === "ship" || m === "ufo") || !(s.cslXe > 0) || s.dead) return false;
    s.y = y; s.vy = -launchOff(s.cslRise || 1, sp, rideT + 1, m); s.cslEdge = undefined; return true; };
  // an upside-down ship or UFO that a block lifts off the rising floor slope it rides is thrown on up with the slope's launch (137210453 in GD, 2026-12-25, tick 7717: a UFO after 12
  // ticks at 2x on a moved slope, 3.453 = half of it). GDLM_LIFTEDOFF=0 = no throw
  // ... and past his own cap of 6.4, as every other throw (Artificial level 139168426 in GD, 2026-12-29, 11615: 9.798, then 9.712). GDLM_LIFTBOOST=0 = back to 6.4 the tick after
  const LIFTBOOST = ENV.GDLM_LIFTBOOST !== "0";
  const LIFTEDOFF = ENV.GDLM_LIFTEDOFF !== "0";
  const liftedOff = (s, m, sp, rideT) => { if (LIFTEDOFF && s.grav === -1 && s.mode === m && (m === "ship" || m === "ufo") && !s.dead) { s.vy = Math.max(s.vy, launchOff(s.cslRise || 1, sp, rideT, m)); if (LIFTBOOST && s.vy > -C.SHIP_DOWN) s.boost = true; } };
  // a swing pushed down along a ceiling slope is held level with its low end for a tick and thrown the tick after, by the launch's own rule (Force #3, 20990-20991: -4.734 off a 2:1 slope
  // at 3x after 3 ticks on it, the 0.4 floor). ONE sample. GDLM_SWINGDOWNOFF=0 = it keeps its own speed
  const SWINGDOWNOFF = ENV.GDLM_SWINGDOWNOFF !== "0";
  const BALLOFFT = ENV.GDLM_BALLOFFT !== "0";
  // ... and one that is past that end without a tick level with it is thrown on the tick its contact point passes it, moved by its own speed (Digital Descent 37456092 in GD, 2027-01-01, 9385: a 1:2 one
  // at 4x, 17 ticks, -3.927 = 17/24 of the launch). ONE sighting; cube, robot and swing UNMEASURED. GDLM_BALLPAST=0 = it only falls on
  const BALLPAST = ENV.GDLM_BALLPAST !== "0", ballPast = (s, m, objs, px, py) => { if (!(BALLPAST && m === "ball" && s.mode === m && s.grav === 1 && s.riseT === s.tick - 1 && s.slT && !s.onSlope && !s.act && s.vy < 0 && !s.dead)) return false;
    const h = halfOf(s), f = q => h * Math.tan(Math.atan(q.rise) / 2), q = objs.find(q => q.kind === "slope" && q.ceil && q.down > 0 && s.x + f(q) > q.x1 && px + f(q) <= q.x1 && Math.abs(py + h - q.y0 - (q.x1 - px - f(q)) * q.rise) < 0.6); if (q) s.bdE = q.i; return !!q; };
  const ballOff = (s, sp, w) => { const b = s.bdE; s.bdE = undefined; const c = s.mode === "cube" || ROBOTDROP && s.mode === "robot"; if ((c || s.mode === "ball" || SWINGDOWNOFF && s.mode === "swing") && s.grav === 1 && !s.grounded && !s.act && s.vy < 0) s.vy = Math.min(s.vy, -launchOff(w.items.find(q => q.i === b).rise, sp, c || BALLOFFT ? s.slT || 0 : 0, s.mode)); if (ROBOTDROP && s.mode === "robot") s.hover = C.ROBOT_HOVER - 1; };
  // an upright ball flying UP into a ceiling slope that falls ahead of it, and a mini one, by the same rule as a falling one (BALLDOWN): on the line, its
  // upward speed gone (Inferno #3 75603568 in GD, 10457-10459, mini, a 2:1 slope at 4x). GDLM_BALLDOWN2=0 = the falling full-size ball only
  const BALLDOWN2 = ENV.GDLM_BALLDOWN2 !== "0";
  const CRUSH = ENV.GDLM_CRUSH !== "0";
  function crushed(s, objs) {
    const i = C.INNER / 2, b = CRUSH && objs.find(o => o.kind === "solid" && ov(s.x - i, s.x + i, s.y - i, s.y + i, o));
    if (b) { s.dead = true; s.why = "block"; s.killer = b.o; }
  }
  const TAPSTAY = ENV.GDLM_TAPSTAY !== "0";
  // ... and a cube a blue pad turned over on such a slope: up along the line, its own speed growing all the while (Magic #1 37269362 in GD, 2026-12-29, 7505 on: 3.2285 a tick on a 2:1
  // slope, vy 6.4 to 7.9). GDLM_CUBECARRY=0 = through the slope
  const CUBECARRY = ENV.GDLM_CUBECARRY !== "0", slopeCarried = m => m === "ball" || CUBECARRY && m === "cube";
  // an upside-down UFO too slides on past a line hidden in the low end of the ceiling slope it rides, and is thrown off that end (Force #3 110772842 in GD, 2026-12-30, 16755-16762: a moving
  // 1:2 slope, -4.129; the sim put it under the line, 5.2 lower, and let it go with no speed). ONE sighting. GDLM_UFOBEHIND=0 = the line catches it
  const UFOBEHIND = ENV.GDLM_UFOBEHIND !== "0";
  // ... and is held level with that end for its tick also when the slope goes up out of reach meanwhile, by no more than its own step (the same play, 16761: 0.165 a tick). The other
  // riders upside down by the same rule, UNMEASURED. Not at a slope at rest (a swing hung there for good: 151247337.part15, 1951). GDLM_ENDRISE=0 = he is let go there, not thrown
  const ENDRISE = ENV.GDLM_ENDRISE !== "0", endRise = (w, s, b, gap) => ENDRISE && b.dyn && b.down > 0 && s.cslXe === b.x1 && s.vy >= 0 && gap > 1e-6 && gap <= blockRise(w, s, b) + 1e-6;
  const FLIPWAVE = ENV.GDLM_FLIPWAVE !== "0", FLIPHEAD = ENV.GDLM_FLIPHEAD !== "0", BEHINDSLOPE = ENV.GDLM_BEHINDSLOPE !== "0";
  // three slope cases from the second round of main levels in GD (2026-12-24; PHYSICS.md "What the main levels played in GD showed")
  const JUMPEDGE = ENV.GDLM_JUMPEDGE !== "0", MINICEIL = ENV.GDLM_MINICEIL !== "0", UFOFOOT = ENV.GDLM_UFOFOOT !== "0";
  // GD puts a player on the ground back on it BEFORE its pads and portals, so the tick's gravity step is lost there and kept on a block:
  // all 32 yellow pads taken standing in the 22 main levels in GD (2026-12-24) moved 0 from the ground (15) and -0.049 from a block (17),
  // and the 24 gravity portals the same way. GDLM_FLOORSTEP=0 = the step kept on the ground too
  const ORBEDGE = ENV.GDLM_ORBEDGE !== "0";
  const BALLPAD = ENV.GDLM_BALLPAD !== "0";
  const FLOORSTEP = ENV.GDLM_FLOORSTEP !== "0";
  // GD's playerIsFallingBugged in dual (m_unkA99, set by toggleDualMode): the UPRIGHT player's test is turned round too, so with
  // the gravity bug left in, both players count as falling only past 2g downwards. Hexagon Force's second ship (probe log
  // 2026-12-24, step 8483: held at vy -1.911 it pulls 0.086 a tick, not 0.108; dead at 8809 as in GD). GDLM_DUALFALL=0 = old.
  const DUALFALL = ENV.GDLM_DUALFALL !== "0";
  const DUALFREE = ENV.GDLM_DUALFREE !== "0";   // a dual portal in free mode (key 111) sets no band: lib/dual.js setBand
  // three more from the same runs, played again with new routes (2026-12-24, PHYSICS.md "What the main levels played in GD showed"):
  // NAJLAND: landing on a "no auto jump" block (1813) with the button down drops the hold, no jump until it is let go (Fingerdash,
  // tick 7412; not with a "flip on head hit" 2866 armed beside it: Dash, tick 3192, a held landing on the ceiling jumped at once); HHEAD: under an H block (1859) a head is stopped where the BOX meets the underside, not where the kill box does (Dash,
  // tick 2627: a mini cube held 9 under the face); VTIP: an upside-down ship / ball that comes down a falling ceiling slope onto the
  // tip where a rising one starts is not lifted onto the rising one early (Hexagon Force, tick 8714). GDLM_<name>=0 = off
  // HFALL: the H block saves a head, not a cube that is falling when its kill box meets the block (Spike #3 34851342 in GD, 2026-12-26, tick 11621, two plays: dead on a thin line's side)
  const HFALL = ENV.GDLM_HFALL !== "0", NAJLAND = ENV.GDLM_NAJLAND !== "0", HHEAD = ENV.GDLM_HHEAD !== "0", HDEEP = +(ENV.GDLM_HDEEP || 10), VTIP = ENV.GDLM_VTIP !== "0";
  // ... but a press nothing has used yet (made as a wave before the cube portal: Death #5 35418014 in GD, 2026-12-28, 35136) does jump there, it is no auto jump; the eight landings in seven
  // levels that did not jump had all used theirs on an orb or a jump. GDLM_NAJNEW=0 = dropped too
  const NAJNEW = ENV.GDLM_NAJNEW !== "0";
  // ... and at the next one too, while it stays down (Galaxy #4 83315343 in GD, 2026-12-29: 9823 and, upside down, 9852). ONE sighting. GDLM_NAJKEEP=0 = only the first
  const NAJKEEP = ENV.GDLM_NAJKEEP !== "0";
  const najLand = (s, inp) => { if (NAJLAND && !(s.fhArm > 0) && s.grounded && !s.wasG && inp.held && s.mode === "cube") { if (NAJNEW && s.ring) s.najF = NAJKEEP; else if (!s.najF) s.najHold = true; } };
  // a "no auto jump" block (1813) set into the surface he lands on is touched edge on edge (151575889 in GD, 2026-12-25, tick 1855: an upside-down
  // cube held onto a ceiling with one in it does not jump). GDLM_NAJEDGE=0 = only by overlapping it
  // a force block turned off the grid is touched by its turned square against the cube's own turned box (Artificial level 139168426 in GD, 2026-12-29: two of scale 2 at 37.81 degrees
  // push from 10707 and 10709, the box round them met at 10702; GD's cube at 29.4 degrees at 10706, only 28 to 33 fits both). GDLM_FORCEOBB=0 = the box round it
  const FORCEOBB = ENV.GDLM_FORCEOBB !== "0", forceMet = (s, b) => !FORCEOBB || !b.obb || b.d.round || obbHit2(b, s.x, s.y, halfOf(s), s.mode === "wave" ? 0 : s.rot);
  const NAJEDGE = ENV.GDLM_NAJEDGE !== "0", MODOBB = ENV.GDLM_MODOBB !== "0", SHRINKCUBE = ENV.GDLM_SHRINKCUBE !== "0",
    modTouch = (s, b) => b.d.mod === "force" && !forceMet(s, b) ? false : (NAJEDGE && b.d.mod === "noAutoJump" && !b.obb ? touchingEdge(s, b) : touching(s, b) && (!MODOBB || !b.obb || b.d.mod !== "stopDash" || !s.dashing || obbHit2(b, s.x, s.y, halfOf(s), s.dashDeg || 0)));
  const onFloor = s => FLOORSTEP && s.grounded && s.grav === 1 && s.y - halfOf(s) < 1e-6;
  const CEILSEAM = ENV.GDLM_CEILSEAM !== "0", TIPPUSH = ENV.GDLM_TIPPUSH !== "0";
  // a mini upside-down cube does too: 9 / cos(angle) under a climbing 2:1 line, up it with vy 0 until the flat ceiling after it (9229228 in GD,
  // 2026-12-25, ticks 967-973). A full-size one too (43537990, 6813; 44063088, 806). GDLM_UDSTICK=0 = it lets go and falls up after the line
  const UDSTICK = ENV.GDLM_UDSTICK !== "0";
  const CEILSTICK = ENV.GDLM_CEILSTICK !== "0";   // an upside-down spider holds on to a climbing ceiling slope
  const WAVERIDE = ENV.GDLM_WAVERIDE !== "0";
  // a wave flying down along a falling 45-degree floor slope keeps its speed: Theory of Everything 2 in GD (2026-12-25, ticks 13963-13977)
  // has vy -6.457 all the way down, and the ship portal at its foot hands the ship a quarter of it (-1.614); the sim had it at 0.
  // GDLM_WAVEPARALLEL=0 = no speed there
  // ...and one flying up along a rising slope as steep as its own way keeps its speed too, and is not riding it: a mini wave on a 2:1 slope has vy 6.457
  // all the way, the UFO portal hands on a quarter of that (1.614), and he is thrown off the slope's top as one who has just come onto it
  // (91791295 in GD, 2026-12-26, ticks 5811-5818, second player). GDLM_WAVEALONG=0 = the slope's own climb
  const WAVEALONG = ENV.GDLM_WAVEALONG !== "0";
  function alongWave(s, y, vy) { if (WAVEALONG && vy > 0 && Math.abs(s.y - y) < 0.05) { s.vy = vy; s.onSlope = false; } }
  // a wave on a D block riding down a slope steeper than its own way stays on it, 5 / cos(angle) over the line, tick after tick (Slaughterhouse 27690100 in GD, 2027-01-02, 16543-16567: a mini wave grown to full
  // size on a falling 2:1 slope goes on down at 2.094 a tick; ours let go and flew at 1.047). ONE sighting. GDLM_WAVESTEEP=0 = it flies off
  const WAVESTEEP = ENV.GDLM_WAVESTEEP !== "0";
  // how far over a slope's line he is still taken by it
  function nearOf(s, b, m, wasSlope, flatTop, slopeV, px0) { if (WAVESTEEP && m === "wave" && wasSlope && s.slopeI === b.i && b.up < 0 && b.rise > 1.05 && !flatTop && s.dArm > 0 && s.vy < 0) return Math.abs(s.x - px0) * b.rise;
    return SLOPENEAR && b.up < 0 && !flatTop && !s.onSlope && !wasSlope && (m === "cube" || m === "robot" || m === "spider" || m === "ufo" || BALLNEAR && m === "ball") && s.vy < slopeV || SPEEDSTAY && b.up < 0 && !flatTop && wasSlope && s.slopeI === b.i && m === "cube" && s.vy < 0 && !s.act ? 1 : 0; }
  const WAVEPARALLEL = ENV.GDLM_WAVEPARALLEL !== "0";
  // the flat underside of a FLOOR slope is a ceiling for an upside-down player below it: Theory of Everything 2 in GD (2026-12-25, ticks
  // 9343-9346), an upside-down mini ship is stopped 9 under a 45-degree slope's bottom edge, vy 0; the sim let it fly up into the slope.
  // The other modes by the same rule, UNMEASURED. GDLM_SLOPEUNDER=0 = straight through
  // ...and the flat top of a CEILING slope is a floor for an upright player above it (76421638 in GD, 2026-12-26, ticks 1295-1308: a cube falling onto a
  // half-size 2:1 one stands on it, vy 0; the sim pushed it down under the slope's line). GDLM_SLOPEOVER=0 = pushed down
  // within a landing's 10 of its top, as a block (tick 1457: feet 2.8 under it, met from the side)
  const SLOPEOVER = ENV.GDLM_SLOPEOVER !== "0";
  // ... a falling UFO that meets it from the side within a block's 6 of its top too (Cursed #5 8660411 in GD, 2026-12-29, 15014: feet 4.2 under before the move, 5.6 after it, set on it).
  // Ship and swing UNMEASURED. GDLM_FLATREACH=0 = half a unit
  const FLATREACH = ENV.GDLM_FLATREACH !== "0";
  // the peak of CUBETIP counts from a unit before it: a cube 0.39 short of it and 0.04 under the slope's line falls on, and is held level at the top the
  // tick after (91446593 in GD, 2026-12-26, ticks 1021-1022). ONE sample; the nearest catches on the line itself are 4.1 short (nothing worse in the
  // 22 main levels and 284 community plays, 2026-12-28). GDLM_TIPNEAR=0 = at the peak
  const TIPNEAR = ENV.GDLM_TIPNEAR === "0" ? 0 : 1;
  // read once here, not on every tick
  const DESCTOP = ENV.GDLM_DESC_TOP !== "0";
  const BALLREACH = ENV.GDLM_BALLREACH !== "0";
  const UDBALLTAP = ENV.GDLM_UDBALLTAP !== "0";
  const K_BALLSLOPETAP = ENV.GDLM_BALLSLOPETAP !== "old";
  let togS = null, togT = -1;   // whose press went to a toggle orb this tick (stepOne, a ball's tap)
  // ... and a cube on the ground whose fresh press goes to a toggle orb jumps as from the button held: the full 11.42 on its first tick (Amethyst 119550490 in GD, 2027-01-02, 4771: 2.570 up, ours 2.521).
  // ONE sighting. GDLM_CUBEHELDT=0 = as any fresh press
  const CUBEHELDT = ENV.GDLM_CUBEHELDT !== "0";
  const K_BALLHELD = ENV.GDLM_BALLHELD !== "old", BALLHELDT = ENV.GDLM_BALLHELDT !== "0";
  const heldT = (s, inp, landed, on) => landed && !inp.press || on && togS === s && togT === s.tick;   // no gravity on this tick: held through the landing, or the press went to a toggle orb
  const K_COYOTE_FIX = ENV.GDLM_COYOTE_FIX !== "0";
  // ... nor on the very tick after a slope threw him off (Tidal Wave 86407629 in GD, 2027-01-01, 21737: a mini cube thrown down at 7.392 off a ceiling slope's low end, pressed: no jump). GDLM_LATETHROWN=0 = he jumps
  const LATETHROWN = ENV.GDLM_LATETHROWN !== "0", lateOn = s => !s.grounded && s.og && !(LATETHROWN && s.vy * s.grav > 0);
  const K_COYOTE_AWAY = ENV.GDLM_COYOTE_AWAY !== "old";
  const K_GROW_STOP = ENV.GDLM_GROW_STOP !== "old";
  // a mini cube that comes down over a rising slope's peak, its middle already past it, stands on the peak's level once its feet are a unit under it
  // (76421638 in GD, 2026-12-26, tick 999: feet 0.23 under and it falls on, 1.62 under and it is set level, vy 0, with only 0.01 of its box still over
  // the slope; it jumps on the next tick). GDLM_PEAKTOP=0 = it falls past, =2 = every cube
  // a UFO keeps its climbing speed (2) on the tick it is held at a slope's top, the other modes 0 (Inferno #3 in GD, tick 4976: the next
  // step is 2 less a tick of gravity, 607.921; the sim had 607.481). GDLM_UFOTOP=0 = 0 as the others
  const UFOTOP = ENV.GDLM_UFOTOP !== "0";
  const PEAKTOP = ENV.GDLM_PEAKTOP === undefined ? 1 : +ENV.GDLM_PEAKTOP;
  // a cube grown past the end of the slope it has just come off is set level with the peak too, as the ship (GROWTIP), its speed kept, a pad there taken the same tick (Zodiac 52374843 in GD, 2027-01-02,
  // 4304: 11.4 deep, 273.55 -> 285.000, a yellow pad's 16). ONE sighting. GDLM_GROWTIPCUBE=0 = it stays in the slope
  const GROWTIPCUBE = ENV.GDLM_GROWTIPCUBE !== "0";
  function overPeak(s, b, m, h, py0) { if (GROWTIPCUBE && m === "cube" && !s.mini && s.grav === 1 && b.up > 0 && growTip(s, b, h)) return;
    if (!PEAKTOP || m !== "cube" || !(s.mini || PEAKTOP === 2) || b.up < 0 || b.ceil || s.grav !== 1 || s.vy >= 0 || s.x < b.x1 || s.x - h >= b.x1) return;
    if (s.y - h > b.y1 - 1 || py0 - h < b.y1 - (LAND || 10)) return;
    s.y = b.y1 + h; s.vy = 0; s.grounded = true; s.onSlope = true; s.slopeRise = b.rise; s.slopeI = b.i;   // still on the slope: the jump has a quarter of its launch on top (8.818, not 8.496)
  }
  // ...and an upside-down cube thrown down onto the flat back of a ceiling slope is set on it, its speed gone, once its inner box is in the
  // slope (Erebus 31462941 in GD, 8939: 12.4 deep in a 2:1 one, put 53 higher than the sim's; 0.9 deep in 8660411, 1970, it flies on; other modes UNMEASURED). GDLM_BACKTOP=0 = pushed through
  const BACKTOP = ENV.GDLM_BACKTOP !== "0";
  // nor does the flat back of a ceiling slope lying under the first of two falling slopes in one line catch him at the corner where they meet: he falls on to the second
  // (Bonus #4 28270854 in GD, 2026-12-29, 2902 and 4426: a robot at -7; the sim stood it on the back). GDLM_BACKJOINT=0 = it does
  const BACKJOINT = ENV.GDLM_BACKJOINT !== "0";
  // ... nor does a player who only reaches the corner where a floor slope starts on that very top: the slope's line, drawn on to him, has him (Power #5 76421638 in GD, 2026-12-29,
  // 16099: 786.313, 14.9 before the corner; the simulation had him 8.7 higher, on the tile under the ramp). GDLM_RISEJOINT=0 = on the flat top
  const RISEJOINT = ENV.GDLM_RISEJOINT !== "0";
  // ... nor one whose middle is past the end that such a top shares with a falling floor slope standing on it, his back edge still over both: the slope's line, drawn on to him, has him
  // (Plasma Pulse Finale 38655495 in GD, 2027-01-02, 11782: a mini cube at -15 stands on 291.000, 1:2; ours 294 on the flat top). ONE sighting. GDLM_FALLJOINT=0 = on the flat top
  const FALLJOINT = ENV.GDLM_FALLJOINT !== "0";
  // a ship that climbs a floor slope and comes within 10 under the flat top of the ceiling slope beside it is set on that top and thrown off its slope there; the next slope then only
  // carries it along, it keeps its own speed (Bloodlust 42584142 in GD, 2026-12-29, 30409 to 30419: mini, 2:1 at 3x, 12 ticks, 5.918). GDLM_SHIPFLAT=0 = it climbs on
  const SHIPFLAT = ENV.GDLM_SHIPFLAT !== "0";
  // a ship at the top of the slope it climbed: one only carried along by it (SHIPFLAT) goes on with its own speed, a held one already over the top by itself flies on (RIDE3)
  function shipTop(s, b, h, inp, yMoved) {
    if (SHIPFLAT && s.pin) { s.y = Math.max(s.y, b.y1 + h); s.pin = 0; return true; }
    if (RIDE3 && inp.held && yMoved - h > b.y1) { s.slopeRise = b.rise * b.up; s.slopeEdge = true; return true; }
    return false;
  }
  function overFlat(s, b, m, h, py0, objs) {
    if (SHIPFLAT && m === "ship" && s.x > b.x0 && s.grav === 1 && s.vy > 0 && s.slT > 0 && s.slopeRise > 0 && s.y > b.y1 && s.y - h < b.y1 && s.y - h >= b.y1 - 10) {
      s.vy = launchOff(s.slopeRise, SPEEDS[s.sp], s.slT, m); s.y = b.y1 + h; s.onSlope = s.grounded = false; s.slT = undefined; s.pin = -1; return true; }
    if (BACKTOP && m === "cube" && s.grav === -1 && !s.mini && s.vy < 0 && s.y > b.y1 && s.x + C.INNER / 2 > b.x0 && s.x - C.INNER / 2 < b.x1 && s.y - C.INNER / 2 < b.y1) { s.y = b.y1 + h; s.vy = 0; return true; }
    if (!SLOPEOVER || s.grav !== 1 || m === "wave" || s.vy > 0 || (FLY[m] ? py0 : s.y) - h < b.y1 - (FLY[m] ? FLATREACH && m === "ufo" && s.vy < 0 && b.down < 0 && s.x < b.x0 ? C.FLY_SNAP : 0.5 : LAND || 10)) return false;   // (a flyer beside it may be on its way under it: 75191065, 3522)
    if (tipFore(s, b, h, m, objs) !== null) return false;
    if (BACKJOINT && fallJoint(objs, b)) return true;
    if (FALLJOINT && s.x > b.x1 && !FLY[m] && objs.some(o => o.kind === "slope" && !o.ceil && o.up < 0 && Math.abs(o.x1 - b.x1) < 0.01 && Math.abs(o.y0 - b.y1) < 0.01)) return true;
    if (RISEJOINT && s.x < b.x0 && objs.some(o => o.kind === "slope" && !o.ceil && o.up > 0 && Math.abs(o.x0 - b.x0) < 0.01 && Math.abs(o.y0 - b.y1) < 0.01)) return true;
    s.y = b.y1 + h; s.vy = 0; s.grounded = true; s.onSlope = false; return true;
  }
  // an upside-down cube that flies up past a ceiling slope's low end onto a block that carries on level from there stands on that block, the slope beside it
  // does not hold or throw it (Future demoness 9229228 in GD, 11417 on). GDLM_ENDBLOCK=0 = thrown off the slope's end
  const ENDBLOCK = ENV.GDLM_ENDBLOCK !== "0";
  // nor the robot riding a ceiling slope upside down, as the cube, spider and ball (Lava #5 28677296 in GD, 2026-12-28, 15037: 163.358, the 1:2 line; the sim had 158, the block's). GDLM_ROBOTCARRY=0 = it does
  const ROBOTCARRY = ENV.GDLM_ROBOTCARRY !== "0";
  // a wave with a D block armed is met by a ceiling slope with its own small box, not the cube's 15 (Crystal #5 36792656 in GD, 2026-12-28, 15561: flies on 1.0 under a 1:1 one; the sim
  // had it 9 lower). GDLM_WAVECEILBOX=0 = the 15
  const WAVECEILBOX = ENV.GDLM_WAVECEILBOX !== "0";
  // ... and is held under it as far as any round player, half / cos(angle), sliding along with vy 0 (Force #3 110772842 in GD, 2026-12-30, 20966 on: a mini wave under a 2:1 slope that
  // falls: 6.70 under the line = 3 / cos; the box's corner gave 9, and vy -21.3). ONE sample; upside down left alone. GDLM_WAVECEILROUND=0 = the corner
  // upside down one flying up beside a ceiling slope that climbs away is on that same line, vy 0, and stays there while it flies up: 0.65 short of it a tick before (Abyss of Darkness 49896559 in GD,
  // 2026-12-31, 17321-17345: 45 degrees, 7.07 under the line at its middle). ONE sighting; further off than it moves in a tick left alone. GDLM_WAVEUDROUND=0 = its corner, thrown off
  // ... not while his box is still under the level block the slope climbs away from: that one stops him (Digital Descent 37456092 in GD, 2027-01-01, 11080, player 2: 5 under it, and flying free the tick after; ours 0.76 higher on the slope and kept there). ONE sighting. GDLM_WAVEBLOCKEND=0 = the slope
  const WAVEBLOCKEND = ENV.GDLM_WAVEBLOCKEND !== "0";
  const WAVEUDROUND = ENV.GDLM_WAVEUDROUND !== "0", waveUDRide = (s, b, h, sp, objs) => {
    if (!WAVEUDROUND || s.grav !== -1 || !(s.dArm > 0) || !(b.down < 0) || s.vy < 0 || s.x < b.x0) return false;
    if (s.x > b.x1) return s.x - h < b.x1 && objs.some(q => q.kind === "slope" && q.ceil && q.down < 0 && Math.abs(q.x0 - b.x1) < 0.5 && Math.abs(q.y0 - b.y1) < 0.5);   // the next one in the line has him
    if (WAVEBLOCKEND && s.udwT !== s.tick - 1 && s.x - h < b.x0 && (s.y + h > b.y0 - 0.01 || s.y > b.y0 + (s.x - b.x0) * b.rise - h * Math.hypot(1, b.rise)) && (s.y + h < b.y0 + 0.01 || objs.some(q => q.kind === "solid" && Math.abs(q.x1 - b.x0) < 0.5 && Math.abs(q.y0 - b.y0) < 0.5))) return false;   // (or not over that end's level at all, whatever held him: the line drawn on before the end does not pull him down; player 1, 11264)
    const y = b.y0 + (s.x - b.x0) * b.rise - h * Math.sqrt(1 + b.rise * b.rise); if (s.y < y - sp.x / 4 || s.y > y + C.SNAP + 2) return false;
    s.y = y; s.vy = 0; s.grounded = s.onSlope = true; s.slopeRise = b.rise; s.slopeEdge = false; s.udwT = s.tick; return true; };
  // ... and the falling one an upside-down wave flies up into (Tidal Wave 86407629 in GD, 2027-01-01, 16905-16912: 7.07 under a 45-degree line at its middle, a tick later than by its corner). ONE sighting. GDLM_WAVEUDFALL=0 = its corner
  const WAVEUDFALL = ENV.GDLM_WAVEUDFALL !== "0";
  const WAVECEILROUND = ENV.GDLM_WAVECEILROUND !== "0", waveRound = (s, m) => WAVECEILROUND && m === "wave" && (s.grav === 1 || WAVEUDFALL) && s.dArm > 0;
  // ... and his ticks along it count: a ship he turns into on it is thrown off its end by the whole ride (Tidal Wave 86407629 in GD, 2027-01-01, 31227: -4.477 after 26 ticks; ours -1.791, the smallest share). ONE sighting. GDLM_WAVECOUNT=0 = from the turn on
  const WAVECOUNT = ENV.GDLM_WAVECOUNT !== "0", waveCounts = s => { if (WAVECOUNT) s.riseT = s.tick; return Math.min(s.vy, 0); };
  const ridesAt = (s, m, b, bot, slopeV) => waveRound(s, m) ? waveCounts(s) : bot > b.y0 + 1e-6 || b.down < 0 ? Math.min(s.vy, slopeV) : Math.min(s.vy, 0);
  // an upright cube falling past a ceiling slope's low end is not set level with the end while it is under a unit into it, it falls on by itself (as at a ship's or UFO's tip:
  // Demon #1 18025697 in GD, 2026-12-28, 16246: 0.205 deep, left alone; those 0.205 killed it 1055 ticks later). GDLM_DOWNTIP=0 = set level with the end at once
  const DOWNTIP = ENV.GDLM_DOWNTIP !== "0";
  // an upside-down cube flying up at the low end of a ceiling slope that climbs away is let be until it is a unit into the end's level too, and then stands level with the end
  // till the slope's own line is over that (Crystal #5 36792656 in GD, 2026-12-28, 20464 to 20468; the sim had it on the line drawn on before the slope, 5.9 lower).
  // GDLM_CLIMBTIP=0 = on that line at once
  // ... and at the low end of one that falls, met from past that end (Bloodlust 42584142 in GD, 2026-12-29, 37867: 0.70 in it flies on, 1.6 in it is held), but not for one who just rode down it as the ship (152895958, 11405: held). GDLM_PASTTIP=0 = held at once
  const PASTTIP = ENV.GDLM_PASTTIP !== "0";
  // the thin line inside that end does not hold him sooner either
  const tipLine = (s, b, objs, h, was) => !s.mini && !was && s.cslXe === undefined && s.y + h > b.y0 && s.y + h <= b.y0 + TIP_DEEP && objs.some(q => q.kind === "slope" && q.ceil && q.down > 0 && Math.abs(q.y0 - b.y0) < 0.5
    && b.x0 >= q.x0 - 0.5 && b.x1 <= q.x1 + 0.5 && s.x + 15 * Math.tan(Math.atan(q.rise) / 2) > q.x1);
  const CLIMBTIP = ENV.GDLM_CLIMBTIP !== "0", lowEnd = (b, bot) => CLIMBTIP && b.down < 0 && bot <= b.y0 + 1e-6;
  // a falling swing by the same line (apokalipszis 143490003 in GD, 15359-15363, a 2:1 one: free till the line is met, 4 ticks after its box is over the slope; a cube portal takes it
  // on that tick: GD has the cube at -2 there, ours at -1.68, open). GDLM_SWINGDOWN=0 = thrown down as soon as its box's corner is over it
  const SWINGDOWN = ENV.GDLM_SWINGDOWN !== "0";
  // one still going up past that low end is set level with it once it is a unit in, and goes down at 2 (Force #4 15619194 in GD, 2026-12-29, 15674-15675: 0.25 in, left alone, then 1.03:
  // 705.000, vy 3.468 -> -2; the sim flew on through). GDLM_TIPUP=0 = it does
  const TIPUP = ENV.GDLM_TIPUP !== "0";
  const tipUp = (s, m, b, h) => TIPUP && m === "cube" && s.grav === 1 && !s.mini && s.vy > 0 && b.down > 0 && s.x < b.x1 && s.x + h * Math.tan(Math.atan(b.rise) / 2) >= b.x1;
  // an upside-down UFO thrown down off a ceiling slope faster than its top speed keeps that too, as the upright ship (Treasure #3 116662608 in GD, 2026-12-30, 21803: -14.567, then 0.152 a tick; the sim cut it
  // to -9.412). ONE sighting. GDLM_UFODOWNOVER=0 = cut to the top speed
  const UFODOWNOVER = ENV.GDLM_UFODOWNOVER !== "0", downOver = (m, shipGd, udRide) => SHIPOVER && shipGd || UFODOWNOVER && udRide && m === "ufo";
  // ... and a flap while it slides down that slope does not take it off: the slope pushes it on, its own speed kept while the button is down (2 at least, 0 let go), and throws it at the end as
  // ever (the next play, 21799-21803: -6.648 ... -6.192, then -14.567, moved by its own speed on that tick), and one the slope only meets in its flap is taken along the same way (run17ey, 21782: 21 ticks, -12.746). TWO sightings. GDLM_UDUFOFLAP=0 = taken for standing on the slope
  const UDUFOFLAP = ENV.GDLM_UDUFOFLAP !== "0", udUfo = (m, udRide, riding) => UDUFOFLAP && riding && udRide && m === "ufo";
  const offEnd = (s, m, b, h, objs, udGd, udRide) => s.y + h > b.y0 - 1 - (udUfo(m, udRide, b.down > 0) && s.vy < 0 ? -s.vy * C.DTS : 0) && !(udGd && m === "cube" && udStay(s, b, objs));
  // the speed of one held under a ceiling slope
  const underV = (s, m, b, inp, shipDown, udRide) => m === "ship" && s.grav === -1 && SHIPDEEP && b.down > 0 ? shipSink(s, inp) : udUfo(m, udRide, 1) ? inp.held ? Math.min(s.vy, -2) : 0 : m === "ufo" && shipDown && !(UFOCEIL2 && !inp.held) ? Math.min(s.vy, 0) : shipDown && !inp.held && !(SHIPREACH && b.down < 0) ? Math.min(s.vy, -2) : shipDown && SHIPKEEP ? Math.min(s.vy, 0) : 0;
  const downAlong = (s, m, b, h, objs) => goesDown(s, m, b) && !onRoof(s, m, b, objs) || tipUp(s, m, b, h);
  // a mini cube carried along the slope upside down after a jump that a blue orb turns upright goes on down it and is thrown off it with the speed of its whole ride, as off a floor slope
  // (Bloodlust 42584142 in GD, 2026-12-29, 33494: a 2:1 slope at 3x, 22 ticks from the first touch, -14.466). GDLM_MINIDOWN=0 = neither
  const MINIDOWN = ENV.GDLM_MINIDOWN !== "0";
  // the mini swing as the big one (Force #3 110772842 in GD, 2026-12-30, 20988-20989: 9 / cos under a 2:1 line, 625.70). ONE sample. GDLM_SWINGDOWNMINI=0 = its box's corner
  const SWINGDOWNMINI = ENV.GDLM_SWINGDOWNMINI !== "0";
  // ... not one that comes down on the roof over it: a rising floor slope from the same tip, and his middle over that tip (Treasure #3 116662608 in GD, 2026-12-30, 20796: a mini ball lands on a 1:2
  // roof 0.8 before its tip and rolls up it; the sim set it 22 lower, under the roof). ONE sighting. GDLM_ONROOF=0 = pushed under
  const ONROOF = ENV.GDLM_ONROOF !== "0", onRoof = (s, m, b, objs) => ONROOF && m === "ball" && s.y > b.y1 && objs.some(q => q.kind === "slope" && !q.ceil && q.up > 0 && Math.abs(q.x0 - b.x0) < 0.5 && Math.abs(q.y0 - b.y1) < 0.5);
  // the upright mini cube too: falling slower than a ceiling slope that comes down ahead of it, it is set 9 / cos under the line, its speed kept, until its box is under the low end
  // (Digital Descent 37456092 in GD, 2027-01-02, 16203-16205: a 2:1 slope at 3x, 20.12 under it twice, then free; the sim flew through). Only one that comes onto it in free flight: thrown off it by an orb or as a mode
  // portal turns him, riding it, he has the throw (31462941, 11653; 151331147, 12448). GDLM_MINIPUSH=0 = not pushed
  const MINIPUSH = ENV.GDLM_MINIPUSH !== "0";
  // ... and one still rising that was turned upright the tick before, by a gravity portal (Yatagarasu 28220417 in GD, 2027-01-02, 2143: a 2:1 slope, 20.12 = 9 / cos under its line, vy 2.66 -> -2, and on down it;
  // not up the floor slope that starts at the same corner). ONE sighting. GDLM_MINITURNDOWN=0 = it goes on up
  const MINITURNDOWN = ENV.GDLM_MINITURNDOWN !== "0";
  // an upright swing under a ceiling slope meets it 15 / cos(angle) under its line while it still rises too, and goes down it at -2 at least (TurnOmori 151247337 in GD, 2026-12-31: free at 2515 to 2519 with its box's
  // corner in, vy 0.01 to -0.334; on it at 2520, 21.21 under the line, vy -2, -2.086 ...; ours was thrown down at the slope's speed by the corner). ONE play. GDLM_SWINGUNDER=0 = by the corner while it rises, its own vy
  const SWINGUNDER = ENV.GDLM_SWINGUNDER !== "0";
  // an upside-down swing that moves away from a ceiling slope falling ahead of it more slowly than the slope does is on it all the same, at vy 0 (TurnOmori 151247337 in GD, 2026-12-31: turned by a gravity portal at
  // -2.52 / 2, on it the tick after, 2619, 2919; ours rode it at the slope's own -10.667 and left with that speed). ONE play. GDLM_SWINGUDHOLD=0 = at the slope's speed
  const SWINGUDHOLD = ENV.GDLM_SWINGUDHOLD !== "0", udSwing = (m, udRide) => SWINGUDHOLD && m === "swing" && udRide;
  // ... and a falling mini ball that meets the point where such a slope and the floor slope above it start, its middle under the point: on the lower one's line drawn on before it, its own speed kept, and down it
  // (Yatagarasu 28220417 in GD, 2027-01-02, player 2, 38399: 0.7 under the point, 45 degrees, 12.73 = 9 / cos under the line, vy -7.572; ours threw it up the floor slope). ONE sighting. GDLM_BALLTIPFORE=0 = up the floor slope
  const BALLTIPFORE = ENV.GDLM_BALLTIPFORE !== "0", tipFore = (s, b, h, m, objs) => { if (!BALLTIPFORE || m !== "ball" || !s.mini || s.grav !== 1 || !(s.vy < 0) || !(b.down > 0) || !(s.y < b.y1) || !(s.y + h > b.y0)) return null; const px = s.x + h * Math.tan(Math.atan(b.rise) / 2);
    return px < b.x0 && s.x + h > b.x0 && objs.some(q => q.kind === "slope" && !q.ceil && q.up > 0 && Math.abs(q.x0 - b.x0) < 0.5 && Math.abs(q.y0 - b.y1) < 0.5) ? b.y1 + (b.x0 - px) * b.rise : null; };
  const turnFore = (s, b, h, m) => { if (!MINITURNDOWN || !(turnedNow || s.vy < 0 && s.riseT === s.tick - 1) || m !== "cube" || !s.mini || s.grav !== 1 || !(b.down > 0) || b.rise < 1.9) return null; const px = s.x + h * Math.tan(Math.atan(b.rise) / 2); return px < b.x0 && s.x + h > b.x0 && s.y + h > b.y0 ? b.y1 + (b.x0 - px) * b.rise : null; };   // (the line drawn on before the slope's start)
  const goesDown = (s, m, b) => s.grav === 1 && (!s.mini || (SWINGDOWNMINI && m === "swing") || (BALLDOWN2 && m === "ball") || (m === "cube" && (MINIPUSH && s.vy < 0 && !s.act && s.cslXe === undefined || MINIDOWN && s.pin || MINITURNDOWN && turnedNow && b.rise > 1.9))) && b.down > 0 && ((BALLDOWN2 && m === "ball") || ((m === "ball" ? BALLDOWN : CUBEDOWN && m === "cube" || SWINGDOWN && m === "swing") && (s.vy < 0 || SWINGUNDER && m === "swing" || MINITURNDOWN && turnedNow && m === "cube" && s.mini && b.rise > 1.9)) || (ROBOTDOWN && m === "robot" && s.vy <= 0));
  // a cube that has ridden down the slope where an H block (1859) lies at its low end is set level with that end however little it is in, and thrown off down the tick after, as the ball
  // (Acid #2 127028328 in GD, 2026-12-29, 8736-8737: 45 degrees at 3x, 465.000 and then -4.449 = the launch; 151677971, 3021: 4:1, -10.967; apokalipszis 143490003, 16707: 3.12:1,
  // -11.088). Without an H block it only falls on: 34851342, 13230; 25706351, 12469; 143490003, 15371; Demon #1. GDLM_CUBEDROP=0 = never thrown
  const CUBEDROP = ENV.GDLM_CUBEDROP !== "0";
  // a robot too, and the slope ends its hover: 0 while it is pushed down, level with the end, then thrown (Clubslide 104679338 in GD, 2026-12-30, 12864-12866: a 2:1 one at 1x, jump
  // held, 1035.000, then -4.203 for two ticks: the hover has one more, as at HOVERFLIP; the sim slid on at -2, still hovering). ONE sighting; without an H block it stays at -2 (ROBOTDOWN). GDLM_ROBOTDROP=0 = that everywhere
  const ROBOTDROP = ENV.GDLM_ROBOTDROP !== "0";
  // a cube going down such a slope under H blocks is let go where they end, and dies in the slope two ticks on (Force #4 15619194 in GD, 2026-12-29, 13894-13896, its second player;
  // here at once). ONE sighting. GDLM_HRIDE=0 = it slides on
  const HRIDE = ENV.GDLM_HRIDE !== "0";
  // an upside-down cube riding down a ceiling slope that a gravity portal turns upright stays on its line that tick and leaves at the slope's launch for the ticks it rode, whatever the turn left it (TurnOmori 151247337
  // in GD, 2026-12-31: 2923, -13.690 after 400 ticks on slopes at 3x; 2937, -3.683 falling along it at 1x for 2). ONE play. GDLM_PORTALOFF=0 = it starts from rest, or a gravity step over the line
  const PORTALOFF = ENV.GDLM_PORTALOFF !== "0"; let rodeCsl, rodeTicks = 0, offS = null, offT = -1;   // (the ceiling slope it was on when the tick began, the ticks ridden)
  const portalOff = (s, rise) => { if (!PORTALOFF || !(rodeCsl > 0 || s.udC === s.tick) || s.mode !== "cube" || s.mini || s.grav !== 1 || !s.act || !s.act.startsWith("gravity portal")) return false; s.vy = Math.min(s.vy, -launchOff(rise, SPEEDS[s.sp], rodeTicks, "cube")); offS = s; offT = s.tick; s.flC = s.tick; return true; };
  const pushDown = (s, m, b, h, bot) => { const end = bot <= b.y0 + 1e-6, rode = CUBEDROP && (m === "cube" || ROBOTDROP && m === "robot") && s.hArm > 0 && s.riseT === s.tick - 1; if (rode && end) { s.bdE = b.i; s.bdT = s.tick; }
    if (HRIDE && m === "cube" && !end) { if (s.hArm > 0) s.hrT = s.tick; else if (s.hrT === s.tick - 1 && s.riseT === s.tick - 1) { s.dead = true; s.why = "slope"; s.killer = b.o; return; } }
    if (DOWNTIP && m === "cube" && (end ? !rode && s.y + h - bot < TIP_DEEP : MINIDOWN && s.mini && s.y + h - b.y0 < TIP_DEEP)) return;
    if (SWINGDOWNOFF && m === "swing" && end) { s.bdE = b.i; s.bdT = s.tick; }
    s.y = bot - h; s.riseT = s.tick; downB = b; downS = s; downT = s.tick; if (portalOff(s, b.rise)) return; if (BALLDOWN2 && m === "ball") { if (s.vy > 0) s.vy = 0; if (end) { s.bdE = b.i; s.bdT = s.tick; } } if (ROBOTDROP && m === "robot" && s.hArm > 0) { s.vy = 0; s.hover = C.ROBOT_HOVER; } else if ((m === "robot" || SWINGUNDER && m === "swing") && s.vy > -2 || m === "cube" && s.vy > 0) s.vy = -2;
    if (MINIDOWN && m === "cube" && s.mini && s.pin) s.pin = 2; if (MINIDOWN && m === "cube" && s.pin && s.pinT && s.act === "blue orb") s.vy = Math.min(s.vy, -launchOff(b.rise, SPEEDS[s.sp], s.tick - s.pinT, m)); };
  // an upside-down cube going off the end of a level block where a ceiling slope climbs away: the block has him level first, and the slope takes him only if its line is not already past that
  // (Tidal Wave 86407629 in GD, 2027-01-01, 21525: a mini one at 635, the 1:2 line 0.006 away, stays level to the block's end and falls on freely; the sim's gravity step, 0.05, had put it on the slope).
  // One whose middle was under the slope a tick before, when its line was still lower than the block, has met it and goes on up it (Erebus 31462941, 11898). GDLM_LEVELFIRST=0 = on the slope
  const LEVELFIRST = ENV.GDLM_LEVELFIRST !== "0", levelFirst = (s, b, objs, h, bot) => LEVELFIRST && !metRamp(s, b, h) && s.grav === -1 && s.mode === "cube" && s.cslXe === undefined && b.down < 0 && bot > b.y0 && objs.some(q => q.kind === "solid" && Math.abs(q.x1 - b.x0) < 0.5 && Math.abs(q.y0 - b.y0) < 0.5 && s.x - h < q.x1);
  const endBlock = (s, b, objs, h) => s.vy >= 0 && b.down > 0 && s.x + h * Math.tan(Math.atan(b.rise) / 2) > b.x1 && Math.abs(s.y + h - b.y0) < C.SNAP && objs.some(q => q.kind === "solid" && Math.abs(q.x0 - b.x1) < 0.5 && Math.abs(q.y0 - b.y0) < 0.5 && s.x + h > q.x0);
  // an upside-down cube that flies up to the last of a block under which a 45-degree ceiling slope comes down to its very end is on the slope's tip, not on
  // the block: level for a tick, then thrown off it (Tidal Wave 86407629 in GD, 530 and 531: 225.0, then -5.476, the launch's 0.4 at 4x). Mini and
  // other modes UNMEASURED. GDLM_UDTIPBLOCK=0 = it stands on the block and falls
  const UDTIPBLOCK = ENV.GDLM_UDTIPBLOCK !== "0";
  // an upside-down cube flying up at the lowest point of a ceiling where a slope climbs away from it is stopped level with that point as soon as its front is past it, stands there till its
  // middle is past it, and then falls on freely, the slope's line let be till his back is past it too, whatever slope comes down to the point (Artificial Ascent 27122654 in GD, 2026-12-30, 31657 to 31663, a mini one, 0.77 in: 2:1 down, 1:2 up;
  // Crystal #5 36792656, 20456 to 20465, full size, 0.44 in, 45 degrees up). One that rode a slope to it is thrown (above); where a flat ceiling or a slope in the same line leads up to the point it is not the lowest. GDLM_VSTAND=0 = CLIMBTIP's older reading: a unit in, till the slope's line
  const VSTAND = ENV.GDLM_VSTAND !== "0";
  // unless he has flown up into the slope that comes down to the point: then he is on that slope's line at its contact point, not level with the point (Abyss of Darkness 49896559 in GD,
  // 2026-12-31, 17306: 45 degrees on both sides, 292.95 and not 285.00, and the jump off it a tick later at -11.921). ONE sighting. GDLM_VLINE=0 = level with the point
  const VLINE = ENV.GDLM_VLINE !== "0";
  const vLine = (s, q, objs, h) => VLINE && objs.some(o => { if (o.kind !== "slope" || !o.ceil || !(o.down > 0) || Math.abs(o.x1 - q.x0) > 0.5 || Math.abs(o.y0 - q.y0) > 0.5) return false; const cx = s.x + h * Math.tan(Math.atan(o.rise) / 2); return cx > o.x0 && cx < o.x1 && s.y + h > o.y0 + (o.x1 - cx) * o.rise; });
  function vStand(s, b, objs, h, m, was) {
    if (!VSTAND || was || m !== "cube" || s.mode !== m || s.grav !== -1 || s.cslXe !== undefined || s.cslEdge !== undefined) return 0;
    const q = b.down < 0 ? b : objs.find(o => o.kind === "slope" && o.ceil && o.down < 0 && Math.abs(o.x0 - b.x1) < 0.5 && Math.abs(o.y0 - b.y0) < 0.5);
    if (!q || s.x + h <= q.x0 || objs.some(o => o !== q && Math.abs(o.x1 - q.x0) < 0.5 && (o.kind === "solid" ? Math.abs(o.y0 - q.y0) < 0.5 : o.kind === "slope" && o.ceil && o.down < 0 && Math.abs(o.y1 - q.y0) < 0.5))) return 0;
    if (s.x >= q.x0) { if (s.vsT < s.tick - 1 || s.vsT === undefined || s.x - h >= q.x0) return 0; s.vsT = s.tick; return 2; }
    if (s.y + h <= q.y0 || s.y + h > q.y0 + C.SNAP || s.vy < 0) return s.y + h <= q.y0 ? 2 : 0;
    if (vLine(s, q, objs, h)) return 0;
    s.y = q.y0 - h; s.vy = 0; s.grounded = true; s.vsT = s.tick; return 1;
  }
  // an upside-down cube riding down a ceiling slope whose front meets a block standing out before the slope's low end, its underside level with that end, is set under it at once and thrown down the tick after with the
  // launch for the ticks it rode (Plasma Pulse Finale 38655495 in GD, 2027-01-02, play 388, 28367: 12.9 deep in a 1.5 wide block, 135.00, then -8.318 = 19/24 of the 2:1 launch; ours rode on 5 ticks). ONE sighting;
  // not on a 1:1 slope: there he rides on past the same thin block (Lava #2 28794068, 1189, and Time #2 32614529, 13942, five plays); a block that begins at the slope's end, a mini cube and other modes as before. GDLM_LOWBLOCK=0 = it rides on to the end
  const LOWBLOCK = ENV.GDLM_LOWBLOCK !== "0";
  const lowBlock = (s, b, m, h, objs) => { if (!LOWBLOCK || m !== "cube" || s.mini || s.grav !== -1 || !(b.down > 0) || b.rise < 1.5 || s.cslEdge !== undefined) return; const top = s.y + h; if (top > b.y0 + C.SNAP || top <= b.y0) return;
    if (objs.some(q => q.kind === "solid" && !q.oneway && q.x0 < b.x1 - 0.5 && q.x0 > b.x0 && q.x1 > b.x1 - 0.5 && Math.abs(q.y0 - b.y0) < 0.5 && s.x + h > q.x0)) { s.y = b.y0 - h; s.cslEdge = b.i; } };
  function udEnd(s, b, m, h, objs, gd, bot) { if (gd) lowBlock(s, b, m, h, objs); if (UDEXT && (gd || udExt(m)) && !s.mini && !lowEnd(b, bot)) udMark(s, b); }
  function tipUnder(s, b, objs, h, m, sp, rideT) {
    if (s.cslEdge === b.i && m === "cube" && s.mode === m && s.grav === -1 && Math.abs(s.y + h - b.y0) < 0.3 && !s.act && !udStay(s, b, objs)) { s.y = b.y0 - h; s.vy = -launchOff(b.rise, sp, rideT, m); s.grounded = s.onSlope = false; s.cslEdge = undefined; return true; }
    if (!(m === "cube" && s.mode === m && s.grav === -1 && !s.mini && b.down > 0 && s.grounded && !s.wasG && s.vy === 0 && s.cslXe === undefined && Math.abs(s.y + h - b.y0) < 1e-6 && s.x > b.x1 && s.x - h < b.x1)) return false;
    if (objs.some(q => q !== b && q.kind === "solid" && Math.abs(q.y0 - b.y0) < 0.5 && q.x1 > b.x1 + 0.5 && q.x0 < s.x + h)) return false;
    s.onSlope = true; s.slopeRise = b.rise; s.cslRise = b.rise; s.cslY0 = b.y0; s.cslXe = b.x1; s.cslEdge = b.i; return true;
  }
  const SPEEDSTAY = ENV.GDLM_SPEEDSTAY !== "0";
  // a ball is held level with a falling slope's high end too, as the cube is, until its middle is past it: it rolls on 14 units over a gap (Digital
  // Descent 37456092 in GD, 2341 to 2351). Mini UNMEASURED. GDLM_DESCBALL=0 = it falls into the gap
  const DESCBALL = ENV.GDLM_DESCBALL !== "0";
  // a robot the same (Bonus #4 28270854 in GD, 2026-12-29, 2760 to 2763 and 3723: 4 ticks level with a 1:2 slope's high end, then it falls on to the line). Mini UNMEASURED. GDLM_DESCROBOT=0 = it falls into the gap
  const DESCROBOT = ENV.GDLM_DESCROBOT !== "0", descTop = (s, m) => DESCTOP && (m === "cube" || (DESCBALL && m === "ball" || DESCROBOT && m === "robot") && !s.mini);
  // a MINI ball rolling up a slope steps on to the high end of a falling one in front of it, 4 over its feet, is held there and thrown off (Thinking Space II 119544028 in GD, two plays,
  // tick 2000: a moving 2:1 one, 2.417 after a tick), not on to one that meets its own slope in a peak. In the air UNMEASURED. GDLM_MINISTEP=0 = it rolls on under it
  const MINISTEP = ENV.GDLM_MINISTEP !== "0", miniStep = (s, m, b, was, objs) => MINISTEP && m === "ball" && s.mini && was && b.up < 0 && !objs.some(q => q.kind === "slope" && !q.ceil && q.up > 0 && Math.abs(q.x1 - b.x0) < 0.5 && Math.abs(q.y1 - b.y1) < 0.5);
  // an upside-down cube flying up in front of a falling ceiling slope's high end is caught by the slope's line drawn on before that end, h / cos(angle) under
  // it, and a thin line (468) laid on the slope's flat back does not stop it first (Plasma Pulse 38655495 in GD, 1029 to 1032: a 2:1 slope, y 169.461, then
  // a jump with the slope's quarter, -12.231). GDLM_HIGHLINE=0 = it lands on the thin line. A mini one too (Future
  // demoness 9229228, 11602: 1:2 slope, the thin line upright in its end). GDLM_MINIHIGH=0 = full size only
  // an upside-down cube that jumps off a steep ceiling slope is overtaken by it as gravity slows the jump: the slope takes it along its line, it keeps its own
  // speed and does not land (no second jump on a held button), and the first block at the slope's low end sets it under itself (Plasma Pulse in GD, 1039
  // to 1051). GDLM_UDCARRY=0 = it lands on the slope again
  // the block at the low end stops it that tick and it stands on it the tick after, so a held button jumps a tick later (1051-1053 there). GDLM_CARRYWAIT=0 = it stands at once
  const CARRYWAIT = ENV.GDLM_CARRYWAIT !== "0";
  // ... but one that was riding that slope already (as the ship, the cube portal on its last tick) is held on it and thrown off its end as any rider (152895958 in GD, 2026-12-29, 11405-11406: 0, then -8.806 = 19 ticks of riding, counted from the blue pad; a blue orb or a gravity portal does not start it again: 42584142, 30202, 23262780, 8994). GDLM_RODEDOWN=0 = carried
  const RODEDOWN = ENV.GDLM_RODEDOWN !== "0";
  // a mini ship that a portal turns into a UFO on a slope is thrown off it on that tick, at the old speed, and the slope takes it again as a new rider (Sakupen Egg 58002670 in GD, 8867: 4.505, then
  // off the slope's end 7 ticks later with the smallest share, 0.967; ONE sighting. A full-size ship stays on, 28200611, 5403, and so does a mini cube, 45866767, 7640). For
  // that one tick the speed is held at the slope's own (GD shows the whole 4.505), or the slope would not take it back. GDLM_SHIPUFO=0 = it rides on
  const SHIPUFO = ENV.GDLM_SHIPUFO !== "0", shipUfo = (s, m, rideT, yMoved, sp) => { if (!SHIPUFO || m !== "ship" || s.mode !== "ufo" || !s.mini || !rideT || !(s.y > yMoved + 0.1) || s.grav !== 1 || !(s.slopeRise > 0) || s.dead) return false;
    s.y = yMoved; s.vy = Math.min(launchOff(s.slopeRise, rodeSp(s, sp), rideT, m), sp.x * s.slopeRise / 0.9); s.onSlope = s.grounded = s.slopeEdge = false; return true; };
  const rideTime = (s, m, rideT, ceil, yMoved, sp) => shipUfo(s, m, rideT, yMoved, sp) || m === "ufo" && !ceil && s.cslT === s.tick && s.cslXe === undefined ? undefined : !rideT && !s.mini && foreS === s && foreT === s.tick ? 0 : (s.onSlope || ceil || s.riseT === s.tick || (rideT && s.mode !== m)) && !(RODEDOWN && s.act === "blue pad") ? rideT + 1 : undefined;
  // an upside-down robot coming down slower than the slope is held by it too, full size (Artificial Ascent 27122654 in GD, 2026-12-30, 32994: -0.487 against a 45-degree one at 3x; two ticks
  // more of the ride give its jump the slope's share GD shows, 1.390). ONE sighting. GDLM_ROBOTSLOW=0 = pushed down and let go with it
  // (not while the button still carries his jump)
  const ROBOTSLOW = ENV.GDLM_ROBOTSLOW !== "0", robotSlow = (s, m) => ROBOTSLOW && m === "robot" && !(s.hover < C.ROBOT_HOVER && !s.robotLet);
  // ... and one that jumped off such a slope and is carried along its line is not set under the block at the low end, as the cube is: it goes on under the line (the same play, 33006-33009:
  // 0.9 into the block's underside). ONE sighting. GDLM_ROBOTCARRYON=0 = set under it
  const ROBOTCARRYON = ENV.GDLM_ROBOTCARRYON !== "0", carryStop = (s, m) => UDCARRY && s.udC >= s.tick - 1 && !(ROBOTCARRYON && m === "robot");
  const slowHold = (s, m, udGd, riding, rideT) => udGd && robotSlow(s, m) || SHIPDEEP && m === "ship" || UDBALLSLOW && (m === "ball" || UDBALLSLOW === 1 && udGd && s.mini) || RODEDOWN && udGd && riding && rideT > 1 && !s.act;
  const UDCARRY = ENV.GDLM_UDCARRY !== "0";
  const HIGHLINE = ENV.GDLM_HIGHLINE !== "0", MINIHIGH = ENV.GDLM_MINIHIGH !== "0";
  // ... nor does a thin line with its TOP level with the low end of the slope he slides under stop him, set in the units after it (Future demoness, 11632).
  // GDLM_LINELOW=0 = it does
  const LINELOW = ENV.GDLM_LINELOW !== "0";
  const SLOWLINE = ENV.GDLM_SLOWLINE !== "0";   // see slowEnd
  // one already carried along that very line by the slope before is on it, not over it (Bloodlust 42584142 in GD, 2026-12-29, 33479: two 2:1 slopes in one line; 3e-12 over by rounding
  // it landed and jumped again). GDLM_ONLINE=0 = to the last digit
  const ONLINE = ENV.GDLM_ONLINE !== "0" ? 1e-6 : 0;
  // ... and the mirror: a mini one rising onto a ceiling slope that climbs ahead of it, its middle already past the high end, its box not: on the line drawn on past the end (Tidal Wave 86407629 in GD,
  // 2027-01-01, 21550: 1:2, 4.5 past it, 0.46 short of the line, set on it; 1.46 short the tick before, not yet. He stays on the line until his next press, 11.7 past the end; Society 127323087, 9178-9196: 24.2 past a 1:3 one's, until his press; where it ends by itself UNMEASURED). TWO sightings; full size UNMEASURED. GDLM_UDPASTHIGH=0 = he falls by
  const UDPASTHIGH = ENV.GDLM_UDPASTHIGH !== "0";
  function pastHighEnd(s, b, h, vyMoved) {
    if (!UDPASTHIGH || !s.mini || !(b.down < 0) || !(s.x > b.x1) || s.x - (s.slopeI === b.i && s.wasG ? 27 : h) >= b.x1 || !(s.slopeI === b.i && s.wasG || !s.grounded && vyMoved > 0)) return false;
    const line = b.y1 + (s.x - b.x1) * b.rise - h * Math.hypot(1, b.rise); if (s.y <= line - (s.slopeI === b.i && s.wasG ? 1.5 : 1) || s.y > line + 10) return false;
    s.y = line; s.vy = 0; s.grounded = s.onSlope = true; s.slopeRise = -b.rise; s.slopeI = b.i; return true; }
  function highLine(s, b, h, vyMoved, sp) {
    if (pastHighEnd(s, b, h, vyMoved)) return true;
    if ((s.mini && !MINIHIGH) || !(b.down > 0) || !(s.slopeI === b.i && s.slT && MINIHIGH || !s.grounded && (vyMoved > 0 || (UDBALLSLOW && s.mini || robotSlow(s, s.mode)) && vyMoved > -sp.x * b.rise / 0.9)) || !(s.x < b.x0) || !(s.x + h > b.x0)) return false;
    const line = b.y1 + (b.x0 - s.x) * b.rise - h * Math.hypot(1, b.rise);
    if (s.y <= line + ONLINE || s.y > line + (s.mode === "robot" && vyMoved <= 0 ? 3 : 10)) return false;   // (a slow robot: only as it crosses the line, not one deep over it, who dies of a wedge there: 27122654, 32989)
    s.y = line; s.vy = 0; s.grounded = true; s.onSlope = true; s.slopeRise = b.rise; s.slopeI = b.i; if (s.mini) s.slMini = true; if (vyMoved <= 0 && !s.slT) s.slowL = b.i; return true;
  }
  const lineOnSlope = (s, b, objs) => b.o.id === 468 && s.grav === -1 && (!s.mini || MINIHIGH) && s.x < b.x0 && objs.some(c => c.kind === "slope" && c.ceil && c.down > 0 && Math.abs(c.y1 - b.y0) < 0.5 && Math.abs(c.x0 - b.x0) < 0.5);
  // the mini UFO slides under a ceiling slope by the same rule as the mini ship (Future demoness 9229228 in GD, 4010 to 4035). GDLM_MINIUFO=0 = the corner rule
  const MINIUFO = ENV.GDLM_MINIUFO !== "0";
  const MINIREACH = ENV.GDLM_MINIREACH !== "0";   // UDREACH for the mini cube too: Future demoness 9229228 in GD, 1710, 0.35 short of a 45-degree line. GDLM_MINIREACH=0 = not
  // a cube that comes down on the last of a block, its middle past the block's end and over the high end of a slope that falls from there, stands a tick and
  // then goes down the slope, the block behind it not holding it (Future demoness 9229228 in GD, 2728 to 2744: a mini cube, 1.7 past the end; a tick of
  // free fall at the slope's speed, then on its line; a full-size cube stays on the block: 75191065, 282, 13081515, 3605). GDLM_ENDSLIP=0 = it stands on the block until its box is off it
  const ENDSLIP = ENV.GDLM_ENDSLIP !== "0";
  const ENDPEAK = ENV.GDLM_ENDPEAK !== "0";
  function endSlip(s, b, objs, h, vyMoved, wasSlope, yMoved, sp) {
    if (s.grav !== 1 || !s.mini || !(s.x > b.x1) || wasSlope && s.endI === undefined || Math.max(yMoved, s.y) - h < b.y1 - 10) return false;
    const q = objs.find(o => o.kind === "slope" && !o.ceil && o.up < 0 && Math.abs(o.x0 - b.x1) < 0.5 && Math.abs(o.y1 - b.y1) < 0.5);
    if (!q) return false;
    if (s.endI === q.i) { if (s.y - h > b.y1 - 0.3) { s.y = b.y1 + h - sp.g * C.DTS * C.DTS; s.vy = -sp.x * q.rise; s.grounded = true; s.onSlope = true; s.slopeRise = -q.rise; s.slopeI = s.dtI = q.i; } return true; }
    const past = s.x - h * Math.tan(Math.atan(q.rise) / 2) > q.x0;
    if (vyMoved < -1 && !past) s.endI = q.i;
    // its foot point past the end already: on the falling line at once. With a rising slope up to the same peak it is on that peak the tick after and is
    // thrown off it the next with that slope's launch (Erebus 31462941 in GD, 9897-9899). GDLM_ENDPEAK=0 = the block holds it
    const r = ENDPEAK && past && objs.find(o => o.kind === "slope" && !o.ceil && o.up > 0 && Math.abs(o.x1 - b.x1) < 0.5 && Math.abs(o.y1 - b.y1) < 0.5);
    if (r && s.endI === r.i) { s.y = b.y1 + h; s.vy = 0; s.grounded = s.onSlope = true; s.slopeRise = r.rise; s.slopeI = r.i; s.slopeEdge = true; s.dtI = q.i; s.endI = undefined; return true; }
    if (r && vyMoved < -1 && !wasSlope) { s.y = q.y1 - (s.x - h * Math.tan(Math.atan(q.rise) / 2) - q.x0) * q.rise + h; s.vy = 0; s.grounded = s.onSlope = true; s.slopeRise = -q.rise; s.slopeI = s.dtI = q.i; s.endI = r.i; return true; }
    return false;
  }
  const SLOPEUNDER = ENV.GDLM_SLOPEUNDER !== "0";
  // ... and an upright ship flying up under one is stopped there, vy 0, until its box is past it (17250385 in GD, 2026-12-26, ticks 7064-7066, two plays).
  // The UFO by the same rule, up to 6 in, a flyer's reach (Cursed #5 8660411 in GD, 2026-12-28, tick 15021: falling with its head 3.4 in it passes, the flap sets it
  // under the slope with vy 0). GDLM_FLATUNDER=0 = through; One at rest or on a slope, with one tick of push at most, is left there (126113673, 21970; 75243812, 6672). GDLM_FLATDEEP=0.5 = only from outside
  const FLATDEEP = +(ENV.GDLM_FLATDEEP || 6);
  const FLATUNDER = ENV.GDLM_FLATUNDER !== "0";
  const underSlope = (s, b, h, m, py0) => { if (!(s.grav === 1 && (m === "ship" || m === "ufo") && s.vy >= 0 && py0 + h <= b.y0 + (s.vy > 1 ? FLATDEEP : 0.5) && touching(s, b))) return false; s.y = b.y0 - h; s.vy = 0; return true; };
  // ... a cube met from the side as well, its head up to a landing's 10 over it, as a block (Crimson Planet 45866767 in GD, 445: a cube 5.1 over it is set under it). GDLM_UNDERSIDE=0 = only from below
  // ... but not a cube that is riding a ceiling slope and is past it, on the next one (Inferno #1 91380905 in GD, 2026-12-29, 2816: 3.4 over it). GDLM_UNDERRIDE=0 = set under it
  const UNDERRIDE = ENV.GDLM_UNDERRIDE !== "0", WARPSPAWN = ENV.GDLM_WARPSPAWN !== "0", WARPCALL = WARPSPAWN && ENV.GDLM_WARPCALL !== "0", calledWarp = p => p["62"] === "1" || p["11"] === "1";
  // a player a slope moved this tick lands on a block by where the slope put him, not by where he was the tick before (Inferno #1, 5291: a mini ball 13 over a thin slab's
  // underside, 9.8 the tick before, goes on up). GDLM_SLOPELAND=0 = by either
  const SLOPELAND = ENV.GDLM_SLOPELAND !== "0", landFrom = (s, y0, yMoved) => SLOPELAND && s.y !== yMoved && Math.abs(s.y - yMoved) < 15 ? s.y : y0;
  const TOGGLEONE = ENV.GDLM_TOGGLEONE !== "0";
  const UNDERSIDE = ENV.GDLM_UNDERSIDE !== "0" ? 10 : 0.5;
  // a mini ship that leaves a slope's top faster than the launch keeps its own speed (a full-size one UNMEASURED: the launch, as before; Bloodlust 42584142 in GD, 43, held: 5.838, the launch 5.554). GDLM_TOPKEEP=0 = the launch
  const TOPKEEP = ENV.GDLM_TOPKEEP !== "0";
  // THE THIRD PLAY OF THE FULL HELLGATE IN GD (probe 2026-12-23, attempt 1798035837600; PHYSICS.md "A slope's tip"):
  // SHIPTIP: a ship that meets a 45-degree slope only past its end, on the very tip (a floor peak from above, tick 14173; a
  //   ceiling point from below, tick 22995), is held level with the tip one tick and thrown off it the next at +-2.222 (the
  //   launch's 0.4 floor); a tip less than 1 unit deep does not count yet. The sim slid on, and the ship ended 34 units off.
  // one that still rises, slower than the slope, too (Power #5 76421638 in GD, 2026-12-29, 12761: vy 0.467 at a 2:1 slope, 2.03 deep; thrown at 3.919). GDLM_SHIPTIPUP=0 = only one that sinks
  // one that was on this very slope and grew past its end there is set level with the peak and flies on at its own speed, no throw
  // (Spooky #5 84330334 in GD, 10068: a mini cube on a 2:1 slope into a ship and a normal size portal, 12.2 deep, on at 4.011). GDLM_GROWTIP=0 = it stays in the slope for a tick
  const GROWTIP = ENV.GDLM_GROWTIP !== "0";
  const SHIPTIPUP = ENV.GDLM_SHIPTIPUP !== "0";
  // ...only one that comes toward him: a slab that bobs under a flipped mini UFO let him be while it sank 0.008 and 0.003 a tick and rose 0.0005, and pushed him when it rose 0.0045 (GRIEF 149992717
  // in GD, 2026-12-30, 34661-34664). The cut, 0.002, is a guess between them. GDLM_PUSHTO=0 = whichever way it goes
  const PUSHTO = ENV.GDLM_PUSHTO !== "0";
  const CEILPUSH = ENV.GDLM_CEILPUSH !== "0";   // a sinking ceiling pushes a flyer down (flying blocks, below)
  // ... but only as far as a move trigger moved the block (b.ty): one an AREA move (3006) shifts leaves the flyer alone, as a still block
  // does (500 Cigarettes 137706235 in GD 2026-12-25, tick 6404: a mini ship rises on past it at 4.733, the sim had lifted it; The Other
  // Side 152343286, tick 7848: a swing under one keeps -0.116, the sim gave it -1.0). GDLM_AREAPUSH=1 = both kinds, as before
  const AREAEASE_OLD = ENV.GDLM_AREAEASE === "old";
  const AREAPUSH = ENV.GDLM_AREAPUSH === "1";
  // ... the ball too (Digital Descent 37456092 in GD, tick 2389: 0.99 over the line of a falling 22-degree slope, set on it). GDLM_BALLNEAR=0 = it falls on
  const BALLNEAR = ENV.GDLM_BALLNEAR !== "0";
  // held level with a moving slope's high end, he stands on the block that moves with it under him, and sinks with that (Digital Descent 37456092 in GD, ticks 3437-3449).
  // GDLM_TOPCARRY=0 = he falls behind it
  const TOPCARRY = ENV.GDLM_TOPCARRY !== "0";
  function standTop(s, b, body) { const k = halfOf(s), q = body.find(o => o.dyn && o.kind === "solid" && Math.abs(o.y1 - b.y1) < 1e-3 && o.x0 <= s.x + k && o.x1 >= s.x - k); if (q) standOn(s, q); }
  const SLOPENEAR = ENV.GDLM_SLOPENEAR !== "0";   // a falling player just over a falling slope's line is pulled down onto it (floor slopes, below)
  // (a robot let off a falling slope's high end the same as a cube, SLOPESLOW: 28270854, 2766: .15 under the line at -.582, not caught. GDLM_SLOWROBOT=0 = caught)
  // (and a ball: Cursed #3 69487890 in GD, 2026-12-29, 10926: tapped off a ceiling slope's low end, 6.8 under the line of the falling slope below at -4.28, that slope going down at -10.67: not caught. GDLM_SLOWBALL=0 = caught)
  const SLOWROBOT = ENV.GDLM_SLOWROBOT !== "0", SLOWBALL = ENV.GDLM_SLOWBALL !== "0", slowMode = m => m === "cube" || SLOWROBOT && m === "robot" || SLOWBALL && m === "ball";
  // (by the place, not by the object: a slope's frame and its filling lie on each other, and the twin held him twice as long: 28270854 in GD, 2764. GDLM_TWINTOP=0 = by the object)
  const TWINTOP = ENV.GDLM_TWINTOP !== "0", heldTop = (s, b) => s.x > b.x0 && (s.dtI === b.i || TWINTOP && s.dtX === b.x0 && s.dtY === b.y1);
  const topHeld = (s, b) => { s.vy = 0; s.dtN = s.dtI === b.i ? s.dtN + 1 : 1; s.dtI = b.i; s.dtX = b.x0; s.dtY = b.y1; };
  const DESCHOLD = ENV.GDLM_DESCHOLD !== "0";   // held at a falling slope's high end until the middle is past it (floor slopes, below)
  const HARMNOW = ENV.GDLM_HARMNOW !== "0";   // an H block met on the same tick as its block already saves the head (before the solids, below)
  // such a cube near the top of its jump (under 4 up) stands on the block, so a held button jumps on the next tick (152554545, tick 1375,
  // vy 2.608); 14 and 17 ticks after its take-off, at 9.3 and 6.8, it flies on (151575889, 27483789): the cut between is a guess. GDLM_LIFTJUMP=0
  const LIFTJUMP = ENV.GDLM_LIFTJUMP !== "0";
  // 4.484 stands as well (Demon #3 27786218 in GD, 2026-12-29, 1791), and so does 4.055 at the foot of a rising slope (JUMPFOOT: Magic #1 37269362, 7440), not 8.7 there: the cut is somewhere
  // from 4.5 to 6.8. GDLM_RISELAND=4 = the first guess, and no landing at a slope's foot
  const RISELAND = +(ENV.GDLM_RISELAND || 5);
  // ... a ball too when it comes up a slope that ends at the block, up to 10 under its top, stands on it that tick and leaves
  // with the slope's launch (Digital Descent 37456092 in GD, ticks 3565-3566: 5.5 under). GDLM_BALLRISE=0 = it rolls on up the slope
  const BALLRISE = ENV.GDLM_BALLRISE !== "0";
  // ... and a cube on a block that rises faster than he does stands on it, speed 0, whatever he had: a jump (2.39 a tick) off a block rising 2.62 shows for the press's own tick and is gone
  // (Power #5 76421638 in GD, 2026-12-29, 4571-4640). GDLM_OVERTAKEN=0 = he keeps his speed
  const OVERTAKEN = ENV.GDLM_OVERTAKEN !== "0";
  const overtaken = (w, s, b, inp) => { if (OVERTAKEN && blockRise(w, s, b) * s.grav > s.vy * s.grav * 0.225 + 0.01) { if (inp.press && s.act === "jump") s.spin = 0; else { s.vy = 0; s.grounded = true; } } };   // (no turn begins on the press's tick either)
  const CUBERISE = ENV.GDLM_CUBERISE !== "0";   // a rising cube is lifted onto a moved block's top just over its feet (solids, below)
  // upside down off a ceiling slope that climbs away (UDUFO); and off the peak of a rising floor slope it is held at (Treasure #3 116662608 in GD, 2026-12-30, 21252: a mini one, 2.11 down in the
  // tick = its top speed 9.41, where a plain flap gives 1.50). ONE sighting; the full size and on the slope before its peak UNMEASURED. GDLM_UFOPEAKFLAP=0 = the plain flap there
  const UFOPEAKFLAP = ENV.GDLM_UFOPEAKFLAP !== "0", udFlap = s => s.cslXe < 0 && !s.mini || UFOPEAKFLAP && s.mini && s.cslXe > 0 && s.cslEdge !== undefined;
  const UFOSLOPEFLAP = ENV.GDLM_UFOSLOPEFLAP !== "0";   // a UFO's flap off a rising slope (the flap, below)
  const UDVTIP = ENV.GDLM_UDVTIP !== "0";   // an upside-down cube at the point of two ceiling slopes (ceiling slopes, below)
  // a UFO under a falling ceiling slope is the ship (75191065 in GD, 2026-12-25, ticks 3522-3525): let go it follows the line from vy -2, and off
  // the slope's low end it is launched down (-3.919 = launchOff to the digit). GDLM_UFOCEIL2=0 = it keeps its own vy and is not launched
  const UFOCEIL2 = ENV.GDLM_UFOCEIL2 !== "0";
  // a spider that rides a slope into a teleport portal comes out with vy 0: the ride is no speed of its own (28794068 in GD, 2026-12-25, tick
  // 4435; other modes unmeasured). GDLM_TPSLOPE=0 = the slope's speed kept
  const UDROBOT = ENV.GDLM_UDROBOT !== "0";   // an upside-down robot on ceiling slopes (ceiling slopes, below)
  const UFOTOGGLE = ENV.GDLM_UFOTOGGLE !== "0";   // a UFO's press on a toggle orb goes on to the next orb (orbs, below)
  const BALLDOWN = ENV.GDLM_BALLDOWN !== "0";   // an upright ball falling beside a falling ceiling slope (ceiling slopes, below)
  // the cube by the same rule (151677971 in GD, 2026-12-26, ticks 3006-3018: beside a 4:1 slope, 5.19 down a tick with its own vy; the sim
  // let it fall on into it). GDLM_CUBEDOWN=0 = the box's corner decides
  const CUBEDOWN = ENV.GDLM_CUBEDOWN !== "0";
  const TPSLOPE = ENV.GDLM_TPSLOPE !== "0";
  const GROWSHIP = ENV.GDLM_GROWSHIP !== "0";   // ...and a ship on a floor (The Massacre 75379535 tick 19945, Thermodynamix 76661488 tick 11514 in GD, 2026-12-25); 0 = left 6 in it
  const CUBESTAND = ENV.GDLM_CUBESTAND !== "0";   // a spider that turns into a cube on a block is stood up the same tick (mode portals, below)
  function standTaller(s, h, body) {   // h = the half height it stood with
    for (const q of body) if (q.kind === "solid" && Math.abs(s.grav === 1 ? s.y - h - q.y1 : q.y0 - s.y - h) < 0.01 && q.x1 > s.x - h && q.x0 < s.x + h) { s.y += s.grav * (halfOf(s) - h); return; }
  }
  // A WAVE THAT TURNS CUBE OR ROBOT WITH ITS NEW FEET IN A BLOCK'S TOP STANDS ON IT THE SAME TICK, the other portals of that tick still met with
  // the wave's small box (3325797 tick 11489: feet 9.9 under the top, the 2x portal beside it a tick later; 152803582 tick 9498: a robot, 10.7 under,
  // 8.7 the tick before, the 1x portal a tick later; GD, 2026-12-25). Rising waves UNMEASURED. GDLM_WAVELAND=0 = a tick later, portals by the new box
  // ... a wave turning ship too: its new box in a block on the side it moves to, its middle still outside, is set on it that tick, the highest of them (GRIEF 149992717 in GD, 2026-12-29, 13566: upside
  // down, going down, 10.0 in; 11.7 in, two plays later). GDLM_WAVESHIP=0 = a tick later, up to 6
  // a wave going up a slope that a block over it held down is set on the slope's tip once the block is behind it (GRIEF 149992717 in GD, 2026-12-29, 12584: 2.93:1, 2.04 under the tip, its
  // middle 0.55 past it). ONE sample. GDLM_WAVETIP=0 = it flies on from where it is
  const WAVETIP = ENV.GDLM_WAVETIP !== "0";
  // ... an upside-down one on D tiles that flies up a slope on its head side is set on the tip as soon as its contact point is past it, his middle not yet (Abyss of Darkness 49896559 in GD, 2026-12-31,
  // 17338: a 2:1 one, 313.00 = the tip, and flies on from there; ours 0.33 lower, dead a block further). ONE sighting; upright UNMEASURED. GDLM_WAVEUDTOP=0 = it flies on from the line
  const WAVEUDTOP = ENV.GDLM_WAVEUDTOP !== "0";
  const waveTip = (s, b, h) => { if (WAVEUDTOP && s.grav === -1 && s.dArm > 0 && !b.ceil && b.up > 0 && s.slopeI === b.i && s.vy > 0 && s.x + h * Math.tan(Math.atan(b.rise) / 2) > b.x1 && s.x - h < b.x1 && s.y - h < b.y1 && s.y >= b.y1 && b.y1 - s.y + h < 1.3) { s.y = b.y1 + h; return true; }
    if (!WAVETIP || s.grav !== 1 || b.ceil || !(b.up > 0) || s.slopeI !== b.i || s.onSlope || s.vy <= 0 || s.x < b.x1 || s.x - h >= b.x1 || s.y - h >= b.y1 || s.y < b.y1) return false; s.y = b.y1 + h; return true; };
  // ... and dies when that new box is in a thorn slope, wherever its middle is (GRIEF, the next play, 13566: 11 across and 8 up, dead on the portal's tick), one on its feet's side; on its head's side he lives (1119, 8 by 13). ONE sample each. GDLM_SHIPTHORN=0 = not
  // (in its solid half: how far the box is past the slope's line where it is nearest, 1.15 or more)
  const inThorn = (s, q, k) => { const xa = Math.max(q.x0, s.x - k), xb = Math.min(q.x1, s.x + k); if (xb <= xa || s.y + k <= q.y0 || s.y - k >= q.y1) return false; const T = (q.y1 - q.y0) / (q.x1 - q.x0);
    return q.ceil ? s.y + k - (q.down < 0 ? q.y0 + T * (xa - q.x0) : q.y0 + T * (q.x1 - xb)) > 1.15 : (q.up > 0 ? q.y1 - T * (q.x1 - xb) : q.y1 - T * (xa - q.x0)) - (s.y - k) > 1.15; };
  const SHIPTHORN = ENV.GDLM_SHIPTHORN !== "0";
  // ... a ball and a UFO the same: 14116476 at 5183 (a ball going down, set 5.2 up), 28794068 at 10009 and 89496627 at 9374 (UFOs), GRIEF at 29869 (a ball going up, 8.8 into the block over it, set under it
  // at once; a tick late it falls past a ledge 56 ticks on). GDLM_WAVEBALL=0 = a tick later
  const WAVEBALL = ENV.GDLM_WAVEBALL !== "0", stopsAt = m => m === "ship" || WAVEBALL && (m === "ball" || m === "ufo");
  // ... a ball already going down whose new box reaches into a block over it is set under that one at once, its speed kept (Rever Au Fond 108855943 in GD, 2027-01-01, 8740: 14.6 in, the button let
  // go the tick before). ONE sighting; ship, UFO and upside down UNMEASURED. GDLM_WAVEHEAD=0 = a tick or more later
  const WAVEHEAD = ENV.GDLM_WAVEHEAD !== "0";
  const WAVESHIP = ENV.GDLM_WAVESHIP !== "0";
  const waveShip = (s, body, objs) => { if (!WAVESHIP) return; const k = halfOf(s), g = s.vy < 0 ? 1 : -1; let best = 0;
    if (SHIPTHORN && s.mode === "ship") for (const q of objs) if (q.kind === "slope" && SPIKY.has(q.o.id) && !!q.ceil === (s.grav === -1) && inThorn(s, q, k)) { s.dead = true; s.why = "slope"; s.killer = q.o; return; }
    if (s.vy === 0) return;
    for (const q of body) if (q.kind === "solid" && !q.oneway && q.x1 > s.x - k && q.x0 < s.x + k) { const d = g === 1 ? q.y1 - s.y + k : s.y + k - q.y0; if (d > best && d < k) best = d; }
    if (best) { s.y += g * best; s.vy = 0; } else if (WAVEHEAD && g === 1 && s.grav === 1 && s.mode === "ball") { for (const q of body) if (q.kind === "solid" && !q.oneway && q.x1 > s.x - k && q.x0 < s.x + k && s.y < q.y0 && s.y + k - q.y0 > best) best = s.y + k - q.y0; s.y -= best; } };
  function waveLands(s, py0, body, sp) {
    const k = halfOf(s), g = s.grav; if ((s.y - py0) * g > 0) { if (!WAVELIFT || s.vy !== 0) return; py0 = s.y; }   // carried up by a rising floor: he stands on it all the same
    let best = -Infinity;   // the highest of them (a thin line standing up beside the floor's)
    for (const q of body) if (q.kind === "solid" && q.x1 > s.x - k && q.x0 < s.x + k) {
      const top = g === 1 ? q.y1 : -q.y0;
      if (s.y * g > top && s.y * g - k < top && py0 * g - k >= top - 10) best = Math.max(best, top);
    }
    if (best > -Infinity) { s.y = (best + k) * g; s.vy = 0; s.grounded = true; return; }
    // ... and a cube whose new box is in a falling slope is on its line at once (Acheron 73667628 in GD, 2026-12-28, tick 14271: 8.15 up). Rising slopes and the robot UNMEASURED.
    // GDLM_WAVESLOPELAND=0 = a tick or more later
    if (WAVESLOPELAND && g === 1 && s.mode === "cube") for (const q of body) if (q.kind === "slope" && !q.ceil && q.up < 0 && s.x > q.x0 && s.x < q.x1) {
      const line = q.y1 - (s.x - q.x0) * q.rise, on = line + k * Math.hypot(1, q.rise);
      if (s.y > line && s.y < on) { s.y = on; s.vy = -sp.x * q.rise; s.grounded = s.onSlope = true; s.slopeEdge = false; s.slopeRise = -q.rise; s.slopeI = q.i; return; } }
  }
  // a ball in a moving floor slope and in the block of the same group it lies on, his middle still over the block: set on the slope's line, the block does not kill him (Astro 139882519 in GD, 2026-12-30,
  // 10838: a platform switched on round him, 13 under the line, 2.3 of his kill box in the block). Still pieces, other modes and upside down: UNMEASURED. GDLM_RAMPSAVES=0 = he dies
  const RAMPSAVES = ENV.GDLM_RAMPSAVES !== "0";
  // ... also with his middle under the block's top (the same level in GD, 2026-12-30, 10838 of another play: at -15, 5.25 under it; deeper UNMEASURED). GDLM_RAMPDEEP=0 = only over it
  const RAMPDEEP = +(ENV.GDLM_RAMPDEEP || 6);
  // so saved he stops (speed 0), and the tick after leaves the slope with the smallest launch, 0.4, though it falls away before him (both plays: 1.791 up at 0.7, 80 and 55 ticks in the air).
  // GDLM_RAMPPOP=0 = he slides down it
  const RAMPPOP = ENV.GDLM_RAMPPOP !== "0";
  // What is locked to his height does not follow that set-up (17.1 in the tick; run17eiw, 10839: a pad under him is left 17.1 lower for good; set-ups of 1.1 on a slope are followed). GDLM_RAMPLOCK=0 = it does
  const RAMPLOCK = ENV.GDLM_RAMPLOCK !== "0";
  const rampPop = (w, s, y, sp, m, y0) => { if (s.popT === 2) { if (RAMPLOCK) locksStay(w, s, s.y - y0); s.popT = 1; s.popY = s.y; s.vy = 0; return; } s.y = s.popY + (y - s.popY > 0 ? 0 : y - s.popY); s.vy = launchOff(1, sp, 0, m); s.popT = 0; s.grounded = s.onSlope = s.slopeEdge = false; s.slopeI = undefined; s.slT = 0; };
  const rampSaves = (s, b, objs) => { const on = RAMPSAVES && s.mode === "ball" && b.dyn && s.grav === 1 && s.y > b.y1 - RAMPDEEP && s.vy <= 0 && !!b.groups && objs.some(q => q.kind === "slope" && q.dyn && !q.ceil && !SPIKY.has(q.o.id) && q.groups && q.groups.some(g => b.groups.includes(g)) &&
    s.x > q.x0 && s.x < q.x1 && q.y0 >= b.y0 && q.y0 <= b.y1 && s.y - 15 < (q.up > 0 ? q.y1 - (q.x1 - s.x) * q.rise : q.y1 - (s.x - q.x0) * q.rise)); if (on && RAMPPOP) s.popT = 2; return on; };
  // a wave going down that becomes a cube, ball or UFO with its new box in a ceiling slope that falls ahead of it is h / cos(angle) under its line at once, its speed kept (in GD: 152895958, 9058; 19862531,
  // 4489; 35418014, 16255, cubes at 45 degrees; 59075347, 6779, an upside-down mini UFO at 2:1, off at -2 at least). Not where a size portal takes him the same tick (26681070, 15856). Others UNMEASURED. GDLM_WAVEBIGPUSH=0 = a tick later
  const WAVEBIGPUSH = ENV.GDLM_WAVEBIGPUSH !== "0", waveBigPush = (s, objs) => { const k = halfOf(s); if (!WAVEBIGPUSH || s.vy >= 0 || s.dead || s.mini0 !== undefined && !s.mini0 !== !s.mini || !(s.grav === 1 && (s.mode === "cube" || s.mode === "ball") || s.mode === "ufo" && s.grav === -1)) return; let y = s.y;
    for (const q of objs) if (q.kind === "slope" && q.ceil && q.down > 0 && !SPIKY.has(q.o.id) && s.x > q.x0 && s.x < q.x1) { const line = q.y1 - (s.x - q.x0) * q.rise; if (s.y < line) y = Math.min(y, line - k * Math.hypot(1, q.rise)); }
    if (y < s.y) { s.y = y; if (s.mode === "ufo" && s.vy > -2) s.vy = -2; } };
  const waveBecame = (s, py0, body, sp, objs) => { if (stopsAt(s.mode)) waveShip(s, body, objs); else if (WAVELAND && (s.mode === "cube" || s.mode === "robot")) waveLands(s, py0, body, sp); };
  const WAVESLOPELAND = ENV.GDLM_WAVESLOPELAND !== "0";
  const GROWSTAND = ENV.GDLM_GROWSTAND !== "0";   // a standing cube that grows is stood up the same tick (size portals, below)
  // ... a tick later when what he stands on came before the portal in GD's order: the ground (29394058, 709; 32614529, 9618; 358750, 18318; 848722, 3180), or blocks all in a lower cell than the portal's,
  // one of them in its column (World #1 83313115, 13257: the speed portal he reaches grown comes a tick later too; 213862, 9998; 28179535, 14164; 31462941, 7192). Of the 30 growths of a standing cube in the
  // plays two go the other way (59075347, 10349, and 27690100, 1519: same cell, later). GDLM_GROWLATE=0 = at once
  const GROWLATE = ENV.GDLM_GROWLATE !== "0";
  const growsLater = (s, p, h, objs) => { if (!GROWLATE) return false; if (onFloor(s)) return true; const c = secOf(p), y = yCell(p.o.y + (p.my || 0)), f = s.y - s.grav * h; let at = false;
    for (const q of objs) { if (q.kind !== "solid" || q.x1 <= s.x - 15 || q.x0 >= s.x + 15 || Math.abs((s.grav === 1 ? q.y1 : q.y0) - f) > 1) continue; if (yCell(q.o.y + (q.my || 0)) >= y) return false; if (secOf(q) === c) at = true; } return at; };
  // a pad that stands before the size portal in GD's order (its 100-unit cell, then the place in the level) and is met on the very tick the portal makes him big throws him as the mini he
  // still was: Artificial level 139168426 in GD, 2026-12-28, 9333: a spider at 7.68, 0.8 of 9.6, pad #32613, portal #33656; with the portal first at the full speed (Chaos #3
  // 26897899, 7681: portal #8201, pad #8327; 73667628, 13515, a wave). Made small on that tick, and other cells: UNMEASURED. GDLM_PADSIZE=0 = always the new size
  const PADSIZE = ENV.GDLM_PADSIZE !== "0";
  let grownBy = null;   // the cells as the two stand now: that pad was built a cell higher and moved down 30
  const sameCell = (w, a, b) => secOf(a) === secOf(b) && (!w.ySec || yCell(a.o.y + (a.my || 0)) === yCell(b.o.y + (b.my || 0)));
  const padSized = (w, s, b) => { if (!(PADSIZE && b.d.act === "jump" && s.grew && !s.mini && grownBy && sameCell(w, b, grownBy) && b.i < grownBy.i)) return usePad(w, s, b);
    s.mini = true; usePad(w, s, b); s.mini = false; };
  const GROWPAD = ENV.GDLM_GROWPAD !== "0";   // a pad only the grown cube reaches waits a tick (pads, below)
  const PADSLOPE = ENV.GDLM_PADSLOPE !== "0";   // a pad taken while riding a slope starts from where gravity left him (pads, below)
  const SLOPESLOW = ENV.GDLM_SLOPESLOW !== "0";   // a cube falling slower than a falling slope goes down is not caught by it (floor slopes, below)
  const SINKCUT = +(ENV.GDLM_SINKCUT || -0.02);   // one that sinks 0.025 does not either (Strange #3 99230232, 7533: a mini UFO 5.9 under the top). -0.11 before
  const SINKSNAP = ENV.GDLM_SINKSNAP !== "0";   // ... unless it sinks by 0.11 a tick or more: 152554545 in GD, tick 5366, a UFO not lifted onto one that sinks 0.112 (=0: 0.2)
  const RISESNAP = ENV.GDLM_RISESNAP !== "0";   // a rising flyer is lifted onto a top just over its feet (flying blocks, below)
  // ... but not beside a block that goes away from him: Fire #5 (27448202) in GD 2026-12-25, tick 2940: a ship rising at 4.9 beside a block pile
  // SINKING 0.26 a tick, feet 4.8 under its top, was not lifted and died on the hazard under the top; the sim had put it on top. The cut at 0.2
  // is a guess: Fingerdash's platforms sink 0.1 a tick near its lift (tick 18160), which way they went just then is unchecked. GDLM_RISEUP=0 = any moved block lifts
  const RISEUP = ENV.GDLM_RISEUP !== "0";
  const CUBETIPFLAT = ENV.GDLM_CUBETIPFLAT !== "0";
  // a robot held in its hover that a gravity portal turns over has one more tick of it, then gravity pulls (152685340 in GD, ticks 12200-12202:
  // vy 2.808, 2.808, 3.003). GDLM_HOVERFLIP=0 = the hover goes on to its end
  const HOVERFLIP = ENV.GDLM_HOVERFLIP !== "0";
  // ... and one a blue pad turns over the same (Athanatos 75455747 in GD, 2026-12-29, 12444-12446: vy 5.120, 5.120, 5.310). GDLM_HOVERPAD=0 = the hover goes on to its end
  const HOVERPAD = ENV.GDLM_HOVERPAD !== "0";
  const UFODEEP = ENV.GDLM_UFODEEP === "0" ? Infinity : C.SNAP + 2;
  // a mini UFO 12.1 under the foot of a rising 2:1 slope is not caught: it falls on and dies in the slope's underside (Hexagon Force in GD, 2026-12-27,
  // ticks 11541-11544). One case; the cube's 10 is taken for it. GDLM_MINIUFOFOOT=0 = caught like a full-size one
  const MINIUFOFOOT = ENV.GDLM_MINIUFOFOOT !== "0";
  const UDBALLTIP = ENV.GDLM_UDBALLTIP !== "0";
  const BALLTIP = ENV.GDLM_BALLTIP !== "0";   // a ball falling past the top of a rising slope is held a tick and thrown off (floor slopes, below)
  // a block that comes up fast (over 1.25 a tick) against a player and then slows or stops throws the player on at the block's own speed, 20 at
  // most (GD's postCollision). Touching it is enough, standing on it is not needed: Nine Circles XII (13703326) in GD 2026-12-25, ticks 1194
  // and 1198: an upside-down cube beside a block that drops 3.75 a tick, then less, has vy -15 the tick after. GDLM_BLOCKTHROW=0 = no throw
  const BLOCKTHROW = ENV.GDLM_BLOCKTHROW !== "0";
  // SHIPCEIL: a ship sliding down under a ceiling slope with the button up carries vy -2 (then gravity's share a tick) and stays on
  //   the line, whatever its own speed, until the low end (ticks 22249-22263); held it is 0 (Hexagon Force).
  // UDRIDE: an upside-down ball or ship rides a ceiling slope 15 / cos(angle) under the line (ticks 22243-22248), not on its corner.
  // BALLHEAD: a ball's head stops at half its own height under a block (ticks 14474, 15738: 15; Clutterfunk's 9 is the mini ball).
  const SLOPETOUCH = ENV.GDLM_SLOPETOUCH !== "0", CUBETIP = ENV.GDLM_CUBETIP !== "0", FALLSLOPE = ENV.GDLM_FALLSLOPE !== "0";
  // SHIPKEEP: held under a falling ceiling slope it keeps the fall it came with, losing the button's share a tick; one that falls faster than the
  //   low end's level drops away from it is thrown off that very tick, not held there first (75191065 in GD, 2026-12-25, ticks 8210-8213:
  //   -2.964, -2.856, then 0.619 down and vy -4.734; the sim held it at the corner with 0). GDLM_SHIPKEEP=0 = vy 0, held a tick
  const SHIPKEEP = ENV.GDLM_SHIPKEEP !== "0";
  // FIRSTHOLD: a cube held from the very first tick does not jump on it, only on the next (75214901 in GD, 2026-12-25: a ship portal takes the
  // cube on its first tick; the game's ship starts at vy 0, the sim's had half a jump, 5.482, and flew 43 units over the game's line).
  // MEASURED once; that a cube that stays one jumps a tick later is read off it. GDLM_FIRSTHOLD=0 = jumps at once
  const FIRSTHOLD = ENV.GDLM_FIRSTHOLD !== "0";
  // a mini UFO the same way, by its own smaller foot (Athanatos 75455747 in GD, 2026-12-27, tick 5607: off a 45-degree one after 20 ticks at 1x, vy -4.628 =
  // the launch exactly, the tick its point passes the end). GDLM_UFODROP=0 = it only falls on
  // ... and the full-size one (Cursed #5 8660411 in GD, 2026-12-28, tick 14945: 45 degrees at 2x, vy -5.467). GDLM_UFODROPBIG=0 = only the mini one
  // ... but not one a floor slope carries up on that tick: it goes on up it (Death #4 33244195 in GD, 2026-12-28, 8399 and 8436). GDLM_DROPHELD=0 = thrown all the same
  // a flat block under him on that tick does not keep him from it (Rever Au Fond 108855943 in GD, 2027-01-01, 4800 and 4806: -4.734, moved by his own speed, on the block the tick after, then thrown up
  // the floor slope's end, twice in one play). GDLM_HELDFLAT=0 = a block holds him too
  const DROPHELD = ENV.GDLM_DROPHELD !== "0", HELDFLAT = ENV.GDLM_HELDFLAT !== "0";
  const UFODROP = ENV.GDLM_UFODROP !== "0", UFODROPBIG = ENV.GDLM_UFODROPBIG !== "0";
  const DROPNEAR = +(ENV.GDLM_DROPNEAR || 1000);
  const droppedOff = (s, m) => SHIPKEEP && (m === "ship" && (!s.mini || UFODROP) || UFODROP && m === "ufo" && (s.mini || UFODROPBIG)) && s.grav === 1 && s.cslXe > 0 && s.x + halfOf(s) * Math.tan(Math.atan(s.cslRise || 1) / 2) > s.cslXe - (m === "ship" && !s.mini ? DROPNEAR : 0);
  // an upside-down UFO whose flap speed takes it past the end of the slope it slides down (never seen on its edge) is thrown on all the same, moved by its own speed on that tick
  // (our own GDLM 99 ThumperJumper in GD, 2026-12-30, 6628: -4.628; full size), but one that flaps off the slope itself is not (8660411, 24910: -6.648; 110772842, 16762: -6.871). ONE sighting of the throw. GDLM_UDUFOOFF=0 = it keeps its own speed
  // ... nor slowed by the throw when its own speed is the faster, as the ship (Tartarus 59075347 in GD, 2026-12-30, 6787: -5.676 kept where the throw is 4.734). GDLM_UFOOFFMAX=0 = the throw's speed always
  // ... and the full-size upside-down ship, held down along the slope at its own speed (Gauntlet of Water #3 81764520 in GD, 2026-12-31, 13787: -3.892 moved, then -4.505 = the full 1:2 launch at 3x).
  // And 39853981, 7478: -7.756 off a 2:1 one at 2x. TWO sightings; the mini one UNMEASURED, left. GDLM_UDSHIPOFF=0 = it keeps its own speed
  const UDSHIPOFF = ENV.GDLM_UDSHIPOFF !== "0";
  // ... and the mini one: the same level, 2027-01-01, 34396: moved by its own -5.534, then -8.342, the full 1:1 launch at 3x. ONE sighting. GDLM_UDMINIOFF=0 = it keeps its own speed
  const UDMINIOFF = ENV.GDLM_UDMINIOFF !== "0";
  // ... and as soon as it outruns the slope, half way along it too (Gauntlet of Water #3 81764520 in GD, 2026-12-31, run18za, 13778: -4.322, then -4.505, 17 units before the end). ONE sighting. GDLM_UDSHIPRUN=0 = only at the end
  const UDSHIPRUN = ENV.GDLM_UDSHIPRUN !== "0";
  // a ceiling slope's low end throws an upside-down ship down, as an upright one (Gauntlet of Water #3 81764520 in GD, 2026-12-31, 13787: 239.981, -4.505); only a floor slope throws it up,
  // also when a gravity portal turns him the right way on that very tick (127028328, 11029: +11.836 = the 2:1 launch at 3x). One sighting of each.
  // GDLM_CEILDOWN=0 = up
  const CEILDOWN = ENV.GDLM_CEILDOWN !== "0";
  // ... and by that low end it is not caught again until it is over a unit deep in it, as the upright one: thrown onto the band's floor under the end it lifts off by itself, 75.023, 75.070 ... 75.834, then 75.000 at 0 and
  // thrown again at 0.4 (the same play's player 2, 12783-12794). ONE sighting. GDLM_UDSHIPTIP=0 = caught every second tick
  const UDSHIPTIP = ENV.GDLM_UDSHIPTIP !== "0", tipOnly = (s, m, shipGd, edge, riding) => edge && !riding && (shipGd && SHIPTIP || UFOTIP && m === "ufo" || UDSHIPTIP && m === "ship" && s.grav === -1 && !s.mini);
  // ... also when a floor slope's end had him the tick before: that is no ride under the ceiling one (Tidal Wave 86407629 in GD, 2027-01-01, 31229-31231: between two ends 30 apart he lifts 0.466 off the lower one at 2.069, is stopped by the upper the tick after,
  // then flies free; ours to and fro). ONE sighting; for the flipped ship. GDLM_UNDERIT=0 = any slope
  const UNDERIT = ENV.GDLM_UNDERIT !== "0", underIt = s => s.cslXe !== undefined && !(UNDERIT && s.cslY0 < 0 && s.mode === "ship" && s.grav === -1);
  const UDUFOOFF = ENV.GDLM_UDUFOOFF !== "0", UFOOFFMAX = ENV.GDLM_UFOOFFMAX !== "0";
  // off a ceiling (or flipped floor) slope this tick: which throw, if any (outside stepOne, which must stay under V8's size limit)
  // ... but an upside-down ship the slope has pushed down to the band's floor is not thrown there: it lies on the floor at 0 until its box is past the slope (Gauntlet of Water #3 81764520 in GD,
  // 2026-12-31, 12784-12795: 75.000, vy 0 for 12 ticks, held or not; the sim threw it every second tick). ONE sighting; the right way up UNMEASURED. GDLM_EDGESTAY=0 = thrown
  const EDGESTAY = ENV.GDLM_EDGESTAY !== "0";
  // a ship a rising floor slope carries, turned upside down by a gravity portal: it stays on the slope that tick at 0, no throw, and its ride goes on counting, so the slope's end throws it with the whole of it
  // (76962930 in GD, 2026-12-31, 8302 and 8311: 41 ticks before the portal, 8 after, 4.505 = the full 1:2 launch at 3x; ours threw it down at the portal and up with 0.4). ONE sighting. GDLM_TURNSHIP=0 = that
  const TURNSHIP = ENV.GDLM_TURNSHIP !== "0";
  // an upright UFO under a ceiling slope that a yellow pad throws up meets the slope anew on the next tick, its ride counted from there (Rever Au Fond 108855943 in GD, 2027-01-01, 5291-5293:
  // 16, -2, and off the end -3.337 = the shortest ride, where 37 ticks gave -8.342). GDLM_PADANEW=0 = the ride goes on
  const PADANEW = ENV.GDLM_PADANEW !== "0", padAnew = (s, m) => { if (!PADANEW || m !== "ufo" || s.mode !== m || s.grav !== 1 || s.cslXe === undefined || s.act !== "yellow pad" || s.vy <= 0) return false; s.cslXe = s.cslY0 = s.cslEdge = undefined; return true; };
  // one who first meets the slope's low end with his middle already past it by a flap is stopped by it and no more: no ride, so no throw the tick after (the same play, 5294-5295: a flap up into it, 0, then -0.086).
  // GDLM_PASTTOUCH=0 = thrown off it
  // a MINI ship upside down is thrown off a falling ceiling slope's low end as a full-size one (Water #3 81764520 in GD, 2027-01-01, 34397: 32 ticks, -8.342). GDLM_MINITIPUD=0 = only falls off it
  const MINITIPUD = ENV.GDLM_MINITIPUD !== "0";
  // a UFO that flaps on the tick a ceiling slope's low end throws him down keeps the flap's way up, nothing holds him under the end (Rever Au Fond 108855943 in GD, 2027-01-01, 5293: 1.55 up, -3.337).
  // GDLM_FLAPEND=0 = held under it
  const FLAPEND = ENV.GDLM_FLAPEND !== "0", flapEnd = (s, m, b, edge) => FLAPEND && edge && m === "ufo" && s.grav === 1 && s.act === "flap" && s.cslEdge !== undefined && b.down > 0 && s.cslXe === b.x1;
  const CTLAGAIN = ENV.GDLM_CTLAGAIN !== "0";
  const PASTTOUCH = ENV.GDLM_PASTTOUCH !== "0", pastTouch = (s, m, rideT) => PASTTOUCH && s.evA === "flap" && m === "ufo" && s.mode === m && s.grav === 1 && rideT === 1 && s.cslXe > 0 && s.cslEdge !== undefined && s.prev && s.prev[0] > s.cslXe;
  const leaveCeil = (s, m, sp, rideT, h, resized, rodeCeil, yMoved, vyMoved) => {
    if (!rodeCeil && pastTouch(s, m, rideT)) { s.cslXe = s.cslY0 = s.cslEdge = undefined; return rodeCeil; }
    if (TURNSHIP && m === "ship" && s.mode === m && s.grav === -1 && rideT > 1 && s.slopeEdge && !s.onSlope && s.slopeRise > 0 && s.y > yMoved + 0.01 && s.act && s.act.startsWith("gravity portal") && !s.dead) { s.slopeEdge = false; s.vy = 0; s.riseT = s.tick; }
    if (EDGESTAY && !rodeCeil && m === "ship" && s.mode === m && s.grav === -1 && s.cslEdge !== undefined && s.floorY > 0 && s.y - h <= s.floorY + 0.01 && !s.dead) { s.vy = 0; return rodeCeil; }
    if (rodeCeil && s.mode === "wave" && m !== s.mode && waveOff(s, m, sp, rideT, yMoved)) rodeCeil = false;
    if (PORTALMOVED && m !== "ufo" && rodeCeil && s.grav === 1 && s.mini && h === 15 && shrunkOff(s, m, sp, rideT, yMoved)) rodeCeil = false;
    if (!rodeCeil && STACKFLY && s.sqE === s.tick - 1 && s.sqE > s.sqT && (s.tick - s.sqT) % 2) { s.y -= s.vy * 0.225; s.vy = 0; }   // squeezed, between two throws: held a tick more
    else if (resized && !rodeCeil && shrunkOff(s, m, sp, rideT, yMoved)) { }   // made mini on it, it is off it and thrown (4277)
    else if (!rodeCeil && (UDUFOOFF && m === "ufo" || UDSHIPOFF && m === "ship" && (!s.mini || UDMINIOFF)) && s.mode === m && s.grav === -1 && s.cslXe > 0 && s.cslEdge === undefined && s.vy < 0 && !s.act && (UDSHIPRUN && m === "ship" || s.x + h * Math.tan(Math.atan(s.cslRise || 1) / 2) > s.cslXe) && !s.dead) { s.vy = UFOOFFMAX ? Math.min(vyMoved, -launchOff(s.cslRise || 1, sp, rideT, m)) : -launchOff(s.cslRise || 1, sp, rideT, m); s.y = yMoved; }
    else if (!rodeCeil && SHIPTIP && !(DROPHELD && m === "ufo" && s.grav === 1 && s.y > yMoved + 0.01 && (s.onSlope || !HELDFLAT)) && (s.cslEdge !== undefined || droppedOff(s, m)) && (m === "ship" || (UFOCEIL2 && m === "ufo")) && s.mode === m && (s.grav === 1 || (FLIPSHIP && !s.mini) || MINITIPUD && m === "ship" && s.cslY0 > 0) && !s.dead) { const dir = CEILDOWN ? s.cslY0 < 0 ? 1 : -1 : -s.grav; s.vy = dir * (MINISHIPFOOT ? Math.max(launchOff(s.cslRise || 1, sp, rideT, m), dir * vyMoved) : launchOff(s.cslRise || 1, sp, rideT, m)); s.y = yMoved;   // (never slowed by it: Bloodbath, 1765)
      if (SHIPOVER && s.vy < C.SHIP_DOWN || UFOOVER && s.vy * s.grav < C.SHIP_DOWN) s.boost = true; }
    else if (!rodeCeil && s.cslY0 < 0 && s.cslXe > 0) liftedOff(s, m, sp, rideT);
    return rodeCeil; };
  // a speed portal taken on the last tick of a slope does not change the throw: it is the slope's at the speed he rode it with (Sonic Wave 26681070 in GD,
  // 2026-12-27, tick 3903: a mini ship off a 45-degree slope into 0.5x at 6.906, the full throw at 2x). GDLM_OLDSPEED=0 = the new speed's
  const OLDSPEED = ENV.GDLM_OLDSPEED !== "0", rodeSp = (s, sp) => OLDSPEED && s.spL >= (s.tick - 1) * 8 && s.spL < s.tick * 8 ? SPEEDS[s.spL & 7] : sp;
  const SHIPTIP = ENV.GDLM_SHIPTIP !== "0", SHIPCEIL = ENV.GDLM_SHIPCEIL !== "0", UDRIDE = ENV.GDLM_UDRIDE !== "0", TIP_DEEP = 1;
  // does a flat block carry on level with a slope's end? (then the tip is a floor / a ceiling, no tip)
  const carriesOn = (objs, x, y, dir, top) => objs.some(o => (o.kind === "solid" || o.kind === "slope") && Math.abs((dir > 0 ? o.x0 : o.x1) - x) < 0.5 &&
    (o.kind === "solid" ? Math.abs((top ? o.y1 : o.y0) - y) < 0.5 : top ? !o.ceil && o.up * dir > 0 && Math.abs(o.y0 - y) < 0.5 : o.ceil && o.down * dir > 0 && Math.abs(o.y1 - y) < 0.5));
  const slopeLaunch = (rise, sp) => (3.999 + (Math.min(rise, 2) - 0.5) * (7.405 - 3.999) / 0.5) * sp.x / (0.9 * 5.77000189);
  // the ship's launch down off a ceiling slope's low end, as a share of the floor launch (3.729 measured, 2:1 at 2x)
  // a mini cube's launch off a slope's top: 3.086 off a 45-degree slope at 1x, 0.417 of the normal 7.405 (MEASURED 2026-11-26,
  // the auto beat lab's probe log, tick 2492; 2:1 slopes and other speeds UNMEASURED). GDLM_MINI_LAUNCH=old = the full launch
  const MINI_LAUNCH = 3.086 / 7.405, MINI_LAUNCH_OLD = ENV.GDLM_MINI_LAUNCH === "old";
// a ship thrown off a ceiling slope's low end past its fall cap keeps that speed and is pulled back slowly (step, "over"): GLUNGUS in GD
  // (run 3, 2026-12-16, ticks 6376-6440: off a steep 2:1 line at 3x after 16 ticks at -7.891 = launchOff, then on past -6.4).
  // GDLM_SHIPOVER=old = cut to the cap at once
  // a UFO's flap off a moving block the same (Demon #4 27728679 in GD, 2026-12-29, 6170: a block sinking 0.1 a tick, 0.1 higher). GDLM_FLAPCARRY=0 = with the block's move
  const FLAPCARRY = ENV.GDLM_FLAPCARRY !== "0";
  const SHIPOVERUP = ENV.GDLM_SHIPOVERUP !== "0", CARRYJUMP = ENV.GDLM_CARRYJUMP === "1", TAPCARRY = ENV.GDLM_TAPCARRY !== "0";
  const leaps = s => (s.act === "jump" || TAPCARRY && s.act === "tap" || FLAPCARRY && s.act === "flap") && !s.grounded;
  const UDREACH = ENV.GDLM_UDREACH !== "0";
  // a flip off a 1:2 slope turns the ball by the flat roll, not the slope's 1.118 (20 flips in the ladder plays in GD, 2026-12-28, all 0.708 of it; Sonic Wave 26681070, a turned
  // pad met a tick later, 6935). Off a 2:1 one by the slope's (ROLLK); 45 degrees UNMEASURED. GDLM_FLIPROLL=0 = the slope's
  const FLIPROLL2 = ENV.GDLM_FLIPROLL2 !== "0";   // off 1:1 and 2:1 slopes as well: 13 spots in GD, 2026-12-28 (18025697, 6789 and 6813; 75214901, 5076; 104679338, 2062); =0 = only off 1:2
  // whatever turns his gravity over (a tap, a blue or green orb, a blue pad, a gravity portal) gives him the flat roll, any slope, both sizes (38 of 38 in the ladder plays, 2026-12-29); a yellow or
  // pink orb leaves the slope's on (28794068, 13689: 1.12; 38655495, 3413: 1.87). GDLM_ROLLTURN=0 = by the slope and the size, as before
  const ROLLTURN = ENV.GDLM_ROLLTURN !== "0";
  const FLIPROLL = ENV.GDLM_FLIPROLL !== "0", flatK = (s, on, turned) => ROLLTURN ? turned && s.rollK || 1 : FLIPROLL && ROLLK && s.rollK && (s.rollK < 1.2 || FLIPROLL2 && on && !s.mini) ? s.rollK : 1;
  const BALLSPIN = ENV.GDLM_BALLSPIN !== "0", MINISPIN = +(ENV.GDLM_MINISPIN || 1.25);
  const SHIPOVER = ENV.GDLM_SHIPOVER !== "old";
  const CEIL_LAUNCH = 3.729 / slopeLaunch(0.5, SPEEDS[2]);
  // THE LAUNCH OFF A SLOPE (MEASURED 2026-12-21, GDLM 120 v10 probe run 1797890292494 + the older samples): 0.9 x the slope's own
  // y speed x min(1.12 / angle, 1.54) (7.405 at 45 degrees, 3.999 at 2:1, exact), times the time ridden: ten times the seconds on
  // the slope, 0.4 at least and 1 at most (a full launch takes 24 ticks). That explains every "share" measured one by one above
  // and below: a cube landing on a slope 16 ticks before its top leaves at 4.937 = 16 / 24, a mini cube after 10 ticks at 3.086,
  // the upside-down cube (8 ticks) and spider (4) at 2.962 = the 0.4 floor. Ship, UFO and ball take 0.75 of it: ship 3.729 off a
  // ceiling slope at 2x, mini UFO 5.554 after a full ride, ball 5.755 at 2x after 20 ticks. PHYSICS.md "The launch off a slope".
  // GDLM_SLOPETIME=0 = the old fixed shares
  const SLOPETIME = ENV.GDLM_SLOPETIME !== "0";
  const launchOff = (rise, sp, ticks, m) => q3(0.9 * (sp.x * rise / 0.9) * Math.min(1.12 / Math.atan(rise), 1.54) *
    Math.max(0.4, Math.min(1, ticks / 24)) * (FLY[m] || m === "ball" ? 0.75 : 1));
  // the spider and the robot ride and leave a floor slope as the cube does (GDLM 120 v10, tick 37509: a spider falling past a
  // slope's top is not caught by it, its foot point still over the line, and lands on the block after; the corner rule caught
  // it and threw it 28 units up; the robot by GD's code being one for all modes, UNMEASURED). GDLM_SPIDERFOOT=0 = the corner rule
  // a mini ball tapping off the ceiling slope it slides down gets the same share as a full-size one (Cursed #3 69487890 in GD, 2026-12-29, 10919: 0.770 at 4x). GDLM_UDTAPMINI=0 = nothing
  const UDTAPMINI = ENV.GDLM_UDTAPMINI !== "0";
  const BALLTAPFULL = ENV.GDLM_BALLTAPFULL !== "0", BALLKEEP = ENV.GDLM_BALLKEEP === "1", ROBOTSLOPE = ENV.GDLM_ROBOTSLOPE !== "0";   // see the ball's tap and the robot's jump in stepOne
  const BALLHOLD = ENV.GDLM_BALLHOLD !== "0";         // see the ball's tap in stepOne
  // ... not one that dashes: the button held keeps the dash going, down into a slope and up along it (Rever Au Fond 108855943 in GD, 2027-01-01, 10925). ONE sighting. GDLM_DASHNOTAP=0 = turned over
  const DASHNOTAP = ENV.GDLM_DASHNOTAP !== "0", holdTaps = s => BALLHOLD && !(DASHNOTAP && s.dashing);
  // a swing flips on the press's own tick: GDLM 121 in GD (route run, 2026-12-22), 20 flips, the game's vy at each was one tick
  // of gravity ahead of the sim's (press 8829: -2.127 at 8832, the sim -2.282). GDLM_SWINGLATE=1 = the old rule (gdsolver: a
  // tick later)
  const SWINGNOW = ENV.GDLM_SWINGLATE !== "1";
  const SPIDERFROM = ENV.GDLM_SPIDERFROM !== "old";   // see landY0 in stepOne
  const SPIDERFOOT = ENV.GDLM_SPIDERFOOT !== "0", LEG_FOOT = (m) => SPIDERFOOT && (m === "spider" || m === "robot");
  // the upside-down swing rides a ceiling slope like the ship, 15 / cos(angle) under the line with vy 0 (Dash in GD 2026-12-24, ticks
  // 5165-5188, 21.2 under a 45-degree line; the corner rule had it 30 under). GDLM_SWINGRIDE=0 = the corner rule
  // a ship on a RISING floor slope is carried up its line while its own speed stays its own: let go it is 0, held it is 2 from the first touch
  // and grows by 0.086 a tick (the mirror of SHIPCEIL's -2). Given the slope's speed, a held ship lifted off every few ticks and lost its ride
  // time, so its launch too. Magic #2 (29416734) in GD, 2026-12-25, ticks 8386-8434 (launch 6.906 = 0.75 of the full one after 47 ticks), and
  // Magic #4 (39853981) from 3609. A ship sliding DOWN a floor slope is left as it was. GDLM_SHIPRIDE=0 = the slope's speed
  const SHIPRIDE = ENV.GDLM_SHIPRIDE !== "0";
  // the UFO going up a floor slope the same: 2 with the button down, 0 without (75191065 in GD, 2026-12-25, ticks 3951-3964),
  // and the block under the next, steeper slope does not lift it off the first (4031).
  // Upside down unmeasured. GDLM_UFORIDE=0 = the slope's speed
  const UFORIDE = ENV.GDLM_UFORIDE !== "0";
  // four more slope facts from the ladder levels played in GD (Run 13, 2026-12-25). GDLM_TIP2=0 = without them:
  // - a rising slope's lone tip, nothing carrying on from it, holds a falling cube like CUBETIP's peak (Force #2 68048356, tick 1713: 1.99 deep,
  //   set on the tip's level, jump 11.580 = with the slope's quarter on the next tick)
  // - an upside-down cube that lands under a falling ceiling slope stands on it: the button still down, it jumps the tick after with the slope's
  //   quarter on top (Time #2 32614529, tick 3388: -11.580)
  // - a ship held up a falling ceiling slope passes a ceiling slope that rises again from its low end (VTIP; Jawbreaker 6939821, ticks 2578-2584)
  // - an upside-down MINI cube meets a ceiling slope 9 / cos(angle) under its line (Future demoness 9229228, ticks 1025-1046: it falls up beside
  //   one the corner rule caught it on). Not while another mode or size was riding a slope: Dash (tick 5190) has a cube made mini there thrown
  //   off at -6.906 and is not understood
  const TIP2 = ENV.GDLM_TIP2 !== "0";
  // four more from the same batch of ladder levels in GD (Run 13, 2026-12-25). GDLM_RIDE3=0 = without them:
  // - an upside-down MINI cube that landed under a ceiling slope stays on it, 9 / cos(angle) under the line, to its end (Future demoness 9229228,
  //   ticks 556-559: down 1.298 a tick with vy 0; the sim caught it for one tick, then dropped it). One made mini while riding is still left alone
  // - a pad thrown off a moving block: the block's own move of that tick is not added, as for a jump (Force #2 68048356, tick 2996: +0.048)
  // - a HELD ship whose own step takes it over the top of the slope it rides is thrown off at once, not held at the top a tick
  //   (Jawbreaker 6939821, ticks 2527-2529: 164.772, 166.034 with vy 6.906)
  // - a mini cube's jump off a slope at 0.5x takes the launch's quarter by the general rule (152895958, tick 4389: 9.093 = 8.496 + 0.597)
  const RIDE3 = ENV.GDLM_RIDE3 !== "0";
  const SWINGRIDE = ENV.GDLM_SWINGRIDE !== "0";
  // an upright UFO let down by a falling ceiling slope follows it at the same distance, its own fall speed kept (Geometrical Dominator in
  // GD, 2026-12-24, ticks 15049-15062). GDLM_UFOCEIL=0 = the corner rule
  const UFOCEIL = ENV.GDLM_UFOCEIL !== "0";
  // a thin line stood on its end (468 turned 90: 1.5 wide, 30 high) at the foot of a rising slope is not landed on, the slope takes the player:
  // Geometrical Dominator's UFO falls past the tip of one twice (GD 2026-12-24, ticks 14916 and 15179). One in the open does catch
  // (the same level, tick 13000: the ship's head stops under one). GDLM_THINPOST=0 = landed on
  const THINPOST = ENV.GDLM_THINPOST !== "0";
  const thinPost = (b, body) => THINPOST && b.o.id === 468 && b.x1 - b.x0 < 3 && body.some(c => c.kind === "slope" && !c.ceil && Math.abs(c.y0 - b.y1) < 0.5 && c.x0 <= b.x1 && c.x1 >= b.x0);
  // ... and one that hangs from the low point of a ceiling slope is no ceiling either, the slope's tip takes a flier going up (Cursed #5 8660411 in GD, 2026-12-28, 14955-14957: a UFO's
  // head goes 0.65 past it, then held at the tip and let down at 2). GDLM_HEADPOST=0 = its head stops under the line
  // only where GD lists the slope first: the post first stops him (Death #2 43923301 in GD, 2026-12-29, 5300: 135.000, vy 0, falling on by himself). GDLM_POSTORDER=0 = never a ceiling
  const POSTORDER = ENV.GDLM_POSTORDER !== "0";
  const HEADPOST = ENV.GDLM_HEADPOST !== "0";
  const headPost = (s, b, objs) => HEADPOST && s.grav === 1 && b.x1 - b.x0 < 3 && b.y1 - b.y0 > 20 && objs.some(c => c.kind === "slope" && c.ceil && Math.abs(c.y0 - b.y0) < 0.5 && !(POSTORDER && (cellOf(c) - cellOf(b) || c.i - b.i) > 0) && (c.down > 0 ? Math.abs(c.x1 - b.x1) < 3 : Math.abs(c.x0 - b.x0) < 3));
  // SHIP_FOOT: a full-size ship lands on and rides a floor slope 15 / cos(angle) over its line, the cube's foot rule, is held at the
  // top a tick and thrown off by the time it rode (full Hellgate's fourth GD play, 2026-12-23, ticks 29409-29428: 21.2 over a
  // 45-degree line where the sim caught it at 30, 4 ticks early; 2.798 = 0.75 x the launch x 15/24). GDLM_SHIPFOOT=0 = the corner rule
  // ...and a mini ship by the same rules with its own half, 9: riding 9 / cos(angle) over a floor slope, held a tick at its top and thrown off at 4.734
  // (2:1, 3x), under a ceiling slope, and carried up by a floor slope when upside down (Bloodbath 10565740 in GD, 1709 to 1769; the sim caught it 3 ticks
  // early with a full-size ship's box). A ship that already falls faster than the throw off a ceiling's low end keeps its speed (1765: -6.011).
  // GDLM_MINISHIPFOOT=0 = the corner rule for it
  // the upright swing by the same rule, vy 0 as it goes up, thrown off the top as the ship is (Force #3 110772842 in GD, 2026-12-30, 21017-21089: a mini one falls at -15.3 to 9 / cos over a
  // 45-degree line, rides 72 ticks, leaves at 8.342, the full launch). ONE pass; full size by the same rule, UNMEASURED. GDLM_SWINGFOOT=0 = its box's corner
  const SWINGFOOT = ENV.GDLM_SWINGFOOT !== "0", swingFoot = (m, s) => SWINGFOOT && m === "swing" && s.grav === 1;
  const SHIPFOOT = ENV.GDLM_SHIPFOOT !== "0", MINISHIPFOOT = ENV.GDLM_MINISHIPFOOT !== "0", SHIP_FOOT = (m, s) => SHIPFOOT && m === "ship" && (!s.mini || MINISHIPFOOT) || swingFoot(m, s);
  // the upside-down cube's launch off a ceiling slope's low end, as a share of the floor launch (Fingerdash in GD, probe log
  // 1797123151881, tick 19665: vy -2.962 off a 45-degree slope at 1x; other slopes and speeds UNMEASURED)
  const UD_LAUNCH = +(ENV.GDLM_UDLAUNCH || 2.962) / 7.405;
  // the BALL rides a floor slope by GD's foot rule, is held at the top a tick and launched as the cube is, at 0.625 of its launch
  // (Deadlocked in GD, probe play 2026-12-12, steps 5233-5253: the climb starts 6.2 before the slope, y 195.000 at the top,
  // then vy 5.755 at 2x on 45 degrees; Hexagon Force's 1:2 landing, tick 4325, fits the foot rule too). GDLM_BALL_FOOT=0 = the
  // old corner rule with no hold
  const BALL_FOOT = ENV.GDLM_BALL_FOOT !== "0", BALL_LAUNCH = +(ENV.GDLM_BALL_LAUNCH || 0.625);
  // a UFO rides a floor slope as the cube does (GD's foot rule with its own half, held a tick at the top, then launched):
  // MEASURED 2026-11-26 on a mini UFO, the auto lab's v11 probe log, ticks 736-760 (45 degrees at 1x, launch 5.554 = 0.750
  // of the cube's 7.405); a normal-size UFO's launch is UNMEASURED (the cube's is used). GDLM_UFO_SLOPE=old = the old rule
  const FLIP_GROUND_KILL = ENV.GDLM_FLIP_SOFT === "old" ? 4 : 0;
  const UFO_SLOPE = ENV.GDLM_UFO_SLOPE !== "old", UFO_MINI_LAUNCH = 5.554 / 7.405;

  // a ceiling slope's underside at the lowest point over the player's width
  // gd = GD's own rule (as slopeTop's foot point): the centre shifted by 15 tan(angle / 2) toward the low end, which puts the
  // centre 15 / cos(angle) under the slope's line (MEASURED 2026-11-26 for the ship: the user's Hexagon Force probe log,
  // steps 3010-3040, a held ship slides a 2:1 ceiling slope 16.77 under its line, vy 0)
  function slopeBottom(b, xc, half, gd, ph) {
    if (gd && !SLOPE_OLD) {
      const k = (ph || 15) * Math.tan(Math.atan(b.rise) / 2);
      if (b.down > 0) { const px = xc + k; return px < b.x0 ? null : px > b.x1 ? b.y0 : b.y1 - (px - b.x0) * b.rise; }
      const px = xc - k; return px > b.x1 ? null : px < b.x0 ? b.y0 : b.y1 - (b.x1 - px) * b.rise;
    }
    const k = half === undefined ? 15 : half;
    if (b.down > 0) { const px = Math.min(xc + k, b.x1); return px < b.x0 ? null : b.y1 - (px - b.x0) * b.rise; }
    const px = Math.max(xc - k, b.x0); return px > b.x1 ? null : b.y1 - (b.x1 - px) * b.rise;
  }

  // SPIKE SLOPES: the pit slopes GD marks as hazards (m_slopeIsHazard, GameObject.cpp: 45 degrees 363, 366, 1717, 1723; 2:1 364,
  // 367, 1718, 1724) kill where a plain slope would be landed on: centre within half / cos(angle) of the line at the player's own x
  // (never past the box's end by more than half). Theory of Everything 2 in GD, 2026-12-24: an upside-down UFO rising at a falling
  // ceiling one, 5.1 short of that line on its last tick alive, 3.1 on tick 3815 = dead, so GD's landing reach of 4 on the side
  // gravity pulls to is in; the sim landed the UFO on it and flew on. Other modes and floor ones by the same rule, UNMEASURED.
  // GDLM_HAZSLOPE=0 = the old plain slopes
  // From 8660411 and 23262780 in GD, 2026-12-25 (GDLM_SPIKEBACK=0 = without): one on the player's floor side kills from behind its upright side
  // too, once the centre is past the piece's far edge (an upside-down cube 11.4 beside it: alive 0.8 outside, dead 0.4 inside), one on the
  // head side does not (a cube 1.3 inside, alive); the wave is caught by the same reach whatever its gravity (alive 14.2 and 13.4 from the
  // line, dead at 10.3); and past its thin end the line runs on (that 13.4), it does not stop at the end's height
  const HAZSLOPE = ENV.GDLM_HAZSLOPE !== "0", SPIKE_SLOPES = new Set([363, 364, 366, 367, 1717, 1718, 1723, 1724]), SLOPE_REACH = 4, SPIKEBACK = ENV.GDLM_SPIKEBACK !== "0";
  // a mini wave flying with its gravity at a 2:1 one is caught from 5, not 4: 11.5 from the line dead on the first tick its box meets the slope's (GRIEF 149992717 in GD, 2026-12-29,
  // 9319), 12.48 alive (3979721, 2026, three plays); on the head side 11.34 lives (GRIEF, 5812). ONE death. As in waveSide only once 1 of its
  // box is past the peak: 1.03 dead, 0.72 at 11.3 alive (49896559, 4431), and 23262780 dies on 10409, not a tick before. GDLM_SPIKEMINI=0 = 4
  const SPIKEMINI = ENV.GDLM_SPIKEMINI !== "0", spikeReach = (s, b) => SPIKEMINI && s.mode === "wave" && s.mini && b.rise > 1.5 && (s.grav === 1) !== !!b.ceil && (b.ceil ? s.y + 3 >= b.y0 + 1 : s.y - 3 <= b.y1 - 1) ? 5 : SLOPE_REACH;
  // one who walks into its low end is caught by the same line and the same 4, not only one who falls on it: a cube on the ground, dead at x 13519.79 before a 45-degree one that starts at
  // 13530, alive at 13518.75 (GRIEF 149992717 in GD, 2026-12-29, 11042). Ceiling ones for upside-down players UNMEASURED, left alone. GDLM_SPIKEWALK=0 = only falling
  const SPIKEWALK = ENV.GDLM_SPIKEWALK !== "0";
  function spikeSlope(s, b, h) {
    if (!HAZSLOPE || !SPIKE_SLOPES.has(b.o.id)) return false;
    const off = h * Math.hypot(1, b.rise), dir = b.ceil ? b.down : b.up;
    if (dir > 0 ? s.x > b.x1 : s.x < b.x0) return SPIKEBACK && (s.grav === 1) !== !!b.ceil && s.y > b.y0 && s.y < b.y1;   // behind its upright side
    const px = SPIKEBACK ? s.x : Math.max(b.x0, Math.min(b.x1, s.x));
    if (b.ceil) {
      const line = b.y1 - (b.down > 0 ? px - b.x0 : b.x1 - px) * b.rise;
      return s.y < b.y1 && s.y > Math.max(line - off, b.y0 - h) - ((s.grav === -1 || SPIKEBACK && s.mode === "wave") && s.vy > 0 ? spikeReach(s, b) : 0);
    }
    const line = b.y0 + (b.up > 0 ? px - b.x0 : b.x1 - px) * b.rise;
    return s.y > b.y0 && s.y < Math.min(line + off, b.y1 + h) + ((s.grav === 1 || SPIKEBACK && s.mode === "wave") && (s.vy < 0 || SPIKEWALK && s.grav === 1 && (s.grounded || s.wasG) && s.vy <= 0) ? spikeReach(s, b) : 0);
  }

  // a spider's teleport ends the tick: a spike it lands in counts from the next one, after the floor or slope has set the player (Spooky #1 75191065 in GD, 2026-12-28,
  // tick 9996, two plays: set 1.2 into a spike's box, lifted 22.5 by the slope a tick later, alive). GDLM_SPIDERSAFE=0 = dead at once
  // the button after the controls option (165) and the dead hold (stepOne). A hold already used up when the controls go off works again when they come back on
  // (a ship flies, a cube jumps: 151872047, 152765343, 152755949, 141079854 at 5976, all in GD) but takes no orb: Dreams 141079854 in GD, 2026-12-28, tick 14961,
  // a dash stopped at 14502, controls off 14509-14865, and the ball flies through a pink orb. GDLM_CTLDEAD=0 = the orb takes it
  const CTLDEAD = ENV.GDLM_CTLDEAD !== "0";
  // a button let go in the very tick the controls come back on: the release comes while they are still off and he never gets it, so the hold still counts (Astro 139882519 in GD, 2026-12-30,
  // 11665: a mini ball turns over at once). A swing in the air does not turn over so (Force #3 110772842, 21132, a cleared play), other modes are not measured: a ball on the ground alone. GDLM_CTLLATE=0 = the button is up
  // ...and a cube on the ground jumps (Swaggy 152702190, 2027-01-02, 9831: upside down, -11.42 from the next tick, then dead on the simulation's way). GDLM_CTLLATECUBE=0 = a ball alone
  const CTLLATE = ENV.GDLM_CTLLATE !== "0", CTLLATECUBE = ENV.GDLM_CTLLATECUBE !== "0", backHeld = (s, inp) => inp.held || CTLLATE && s.offH === 2 && (s.mode === "ball" || CTLLATECUBE && s.mode === "cube") && s.grounded;   // offH: with the controls off, 1 = the button is down, 2 = let go this tick
  // ...player 2 too: the trigger has given him his controls before his own step of that tick (Swaggy, 2027-01-02, 9942: he jumps and dies of a spike over him seven ticks later; ours stood). GDLM_CTLLATE2=0 = the button is up
  const CTLLATE2 = ENV.GDLM_CTLLATE2 !== "0";
  // what a toggle orb (1594) calls starts in the orb's own tick, not in the next: a wall it moves has gone one step by the tick after the press (Swaggy 152702190 in GD, 2027-01-02, 11728, 11863, 12707, 12832:
  // four orbs, two up and two down; 4.270 on the first tick). GDLM_RINGSOON=0 = a tick later
  const RINGSOON = ENV.GDLM_RINGSOON !== "0";
  function ctlInput(s, inp) {
    const raw = inp, spent = s.noCtlWas === 2 || !s.noCtlWas && s.noCtl && s.hDead;   // 2: the hold was used up when the controls went off (a pad touched while they are off uses nothing up: 152765343, 7557)
    if (s.noCtl) inp = { ...inp, press: false, held: false };
    else if (s.noCtlWas && inp.held) inp = { ...inp, press: true, noRing: spent && !raw.press };
    else if (CTLLATE2 && CTLLATE && s.noCtlWas && s.offH === 1 && s.grounded && !raw.held && (s.mode === "ball" || CTLLATECUBE && s.mode === "cube")) inp = { ...inp, press: true, held: true };
    s.offH = !s.noCtl ? undefined : raw.held ? 1 : s.offH === 1 ? 2 : undefined;
    s.noCtlWas = s.noCtl ? CTLDEAD && HOLD_DEAD && raw.held && !raw.press && spent ? 2 : true : false;
    if (HOLD_DEAD) { if (inp.press || !inp.held) { s.hDead = false; s.padG = undefined; } else if (s.hDead && !padAgain(s)) inp = { ...inp, held: false }; }
    return inp;
  }
  // an upside-down ball that taps at the very end of a ceiling slope is thrown off it by the slope's own launch in that tick, whatever the tap gave (Demon #1 18025697 in GD, 6789: 9.370
  // down after 19 ticks on a 2:1 slope at 3x, three plays; 19862531, 6757: 6.411 after 13, two plays). GDLM_TAPOFF=0 = the tap's speed
  const TAPOFF = ENV.GDLM_TAPOFF !== "0";
  function tapOff(s, m, sp, ticks, grav0) { if (TAPOFF && m === "ball" && s.mode === m && grav0 === -1 && !s.mini && s.cslEdge !== undefined && s.cslXe > 0 && !s.dead && !s.grounded) s.vy = -launchOff(s.cslRise, sp, ticks, m); }
  // GD's walk (byKind's order) for a list with moved objects in it too, when two portals or pads are near: Demon #1 18025697 in GD, 6111. GDLM_DYNWALK=0 = the list's own order
  const DYNWALK = ENV.GDLM_DYNWALK !== "0", WALKED = { mode: 1, size: 1, gravity: 1, speed: 1, pad: 1, orb: 1, dual: 1 };
  function inWalk(objs) {
    if (!DYNWALK || !REST_ORDER) return objs;
    const at = []; for (let i = 0; i < objs.length; i++) if (WALKED[objs[i].kind]) at.push(i);
    if (at.length < 2) return objs;
    const out = objs.slice(), q = at.map(i => objs[i]).sort((a, b) => bySec(b, a)); for (let k = 0; k < at.length; k++) out[at[k]] = q[k];   // the hazards stay where they are in it
    return out;
  }
  const SPIDERSAFE = ENV.GDLM_SPIDERSAFE !== "0";
  function flip(s) { s.grav = -s.grav; s.vy *= 0.5; s.grounded = false; s.onSlope = false; }

  // spider: jump to the nearest surface on the other side, then gravity points at it
  // GD's own search (PlayerObject::spiderTestJumpInternal, 2.2081, as gdsolver read and measured it on lv22 and
  // custom levels: dp/src/dp/step.hpp spiderTargetGd), frame 0, travelling right:
  //  - SOLIDS in a strip from the player's centre to 14.5 ahead (mini: half + 1); a landing up to 10 behind the
  //    player's own height is still taken; the nearest wins; a solid wholly ahead of the centre only when the player's
  //    box at the landing height meets no other solid of the list (each shrunk 2 top and bottom)
  //  - HAZARDS in a strip of +-4 (mini 2.4) around the centre (a saw by its radius): with no solid in the strip the
  //    solids are asked again over [x - half, x + half + 4]; a hazard nearer than the landing is the landing, and kills
  //  - nothing found: the band's face when a portal set one, else the ground when going down; going up into nothing
  //    with no band: no teleport (gdsolver drops that branch: unmeasured)
  //  - the player rests at the face +- its own half (13.5 spider, 15 cube on a spider orb/pad), gravity flipped,
  //    vy 1.0 the way it went and NOT grounded (GD's dump: onGround 0 on the teleport tick, landing on the next)
  // Before 2026-11-25 this was a guessed +-4.5 strip, landing at +-15, grounded, band ignored: Dash's spider at block 76
  // took a slab edge GD's strip misses and fell into the band's roof instead (gdsolver's real-game plan, tools/tas.js 22).
  const SPIDERDMGBAND = ENV.GDLM_SPIDERDMGBAND !== "0";
  const SPIDERDMG = ENV.GDLM_SPIDERDMG !== "0", DMGBLOCK = new Set([3610]);
  function teleport(w, s) {
    const up = s.grav > 0, gs = up ? 1 : -1, ph = halfOf(s), x = s.x, fromY = s.y;
    const sHalf = s.mini ? ph + 1 : 14.5, hzS = s.mini ? 2.4 : 4;
    const bandWall = isFinite(s.ceilY), bLo = s.floorY, bHi = s.ceilY;
    LOCKDX = lockBack(s); const objs = nearDyn(w, s, near(w, x), true); LOCKDX = 0;   // GD's search walks every section its strip crosses, not only the player's cells
    // a landing on the block ahead that lies inside a hazard block (3610) stands: he goes there and dies of it (Treasure #3 116662608 in GD, 2026-12-30, 19684: up to 2671.5, not to a roof his back is
    // still under). With no block straight ahead the hazard block does send him to that roof (147921736, 151677971, 152826956). ONE sighting. GDLM_SPIDERDMG=0 = it counts as a spike there too
    const strip = [], wide = []; let haz = null;
    const s0 = x, s1 = x + sHalf, w0 = x - ph, w1 = x + ph + 4;
    for (const b of objs) {
      if (b.kind !== "solid" && b.kind !== "slope" && b.kind !== "hazard") continue;
      const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, hw = (b.x1 - b.x0) / 2, hh = (b.y1 - b.y0) / 2;
      const hx = b.kind === "hazard" && b.r > 0 ? b.r : hw, hy = b.kind === "hazard" && b.r > 0 ? b.r : hh;
      if (up ? cy + hy < fromY + ph - 2 : cy - hy > fromY - ph + 2) continue;              // not beyond the player
      if (bandWall && (up ? cy - hy > bHi : cy + hy < bLo)) continue;                      // past the band
      if (b.kind === "hazard") {
        if (cx + hx < x - hzS || cx - hx > x + hzS) continue;
        if (!haz || (cy - haz.cy) * gs < 0) haz = { b, cy };
        continue;
      }
      if (!(b.x1 < s0 || b.x0 > s1)) strip.push(b);
      if (!(b.x1 < w0 || b.x0 > w1)) wide.push(b);
    }
    // a ramp he lands beside, his box over it and his middle not, is met by its line drawn on, but no higher than its top (Abyss of Darkness 49896559 in GD, 2026-12-31, 17838: a falling
    // 45-degree one 5.7 ahead, level with the blocks before it: 373.50 on those; ours 5.69 higher). Below its foot the line does go on: a climbing one ahead is no landing (the same play, 14839).
    // And 75214901, 6468, three plays. GDLM_RAMPEND=0 = past the top too
    const topped = (b, y) => !RAMPEND ? y : up ? Math.max(b.y0, y) : Math.min(b.y1, y);
    const faceOf = b => {
      if (b.kind === "slope" && !!b.ceil === up) {                                         // a ramp facing the search: its line
        const lo = b.ceil ? (b.down > 0 ? b.y1 : b.y0) : (b.up > 0 ? b.y0 : b.y1), hi = b.ceil ? (b.down > 0 ? b.y0 : b.y1) : (b.up > 0 ? b.y1 : b.y0);
        return topped(b, lo + (hi - lo) * (x - b.x0) / (b.x1 - b.x0));
      }
      return up ? b.y0 : b.y1;
    };
    const pick = L => {
      let y = null, solid = false;
      for (const b of L) {
        const rest = faceOf(b) - gs * ph;
        if ((rest - fromY) * gs < -10) continue;
        if (y !== null && (rest - fromY) * gs >= (y - fromY) * gs) continue;
        if (b.x0 > x && L.some(o => o !== b && !(x + ph < o.x0 || o.x1 < x - ph || rest + ph < o.y0 + 2 || o.y1 - 2 < rest - ph))) continue;
        y = rest; solid = true;
      }
      if (y === null && !up && !bandWall) { const rest = ph; if (fromY - rest > 0.5) y = rest; }
      if (y === null && bandWall) y = up ? bHi - ph : bLo + ph;
      return { y, solid };
    };
    const nearer = y => haz && (y === null || (haz.cy - y) * gs < 0);
    let r, onHaz = false;
    const inDmg = y => SPIDERDMG && DMGBLOCK.has(haz.b.o.id) && y > haz.b.y0 && y < haz.b.y1;   // ... a landing on the band's own floor or roof too (Imagine a place 143563955 in GD, 2027-01-02, 17334: up to 2401.5, past a roof 4.6 behind him). GDLM_SPIDERDMGBAND=0 = to that roof
    if (!strip.length && haz && SPIDERDMGBAND && bandWall && inDmg(up ? bHi - ph : bLo + ph)) r = pick(strip);
    else if (!strip.length && haz) { if (!wide.length) onHaz = true; else { r = pick(wide); onHaz = nearer(r.y); } }
    else { r = pick(strip); if (nearer(r.y) && !(r.solid && inDmg(r.y))) { const r2 = wide.length ? pick(wide) : null; if (!r2 || nearer(r2.y)) onHaz = true; else r = r2; } }
    if (onHaz) { s.y = haz.cy; s.dead = true; s.why = "spider teleport onto a hazard"; s.killer = haz.b.o; return; }
    // nothing over him: he goes 3000 up, his box under that line (BIZARRO 152602754 in GD, 2026-12-28, 8029: 1183.5 -> 4170). GDLM_SPIDERFAR=0 = he stays
    if (SPIDERFAR && up && (!r || r.y === null)) r = { y: fromY + 3000 - ph };
    // ... and with a block further up than that too (CHAOTIC 151677971 in GD, 2026-12-29, 23712: 13.5 -> 3000, the block at 3690). GDLM_SPIDERFAR3=0 = up to the block
    if (SPIDERFAR3 && up && r && r.y > fromY + 3000 - ph) r = { y: fromY + 3000 - ph };
    if (!r || r.y === null) return;
    s.y = r.y; s.grav = -s.grav; s.vy = gs; s.grounded = false; s.onSlope = false;
  }

  // A spider orb or pad sends the way its arrow points, whichever way the player falls: up onto the ceiling, or down onto the
  // floor when it is upside down (rot 180 or key 5). Read from three levels that cannot be played otherwise (2026-12-25): Mirage
  // tick 7215 (an upright orb over spikes, met upside down: up to the pads), 142831332 block 166 (a turned orb met by a ball the
  // right way up: down through the gravity portal), 151872047 block 483 (key 5, a cube: down through the spider portal).
  // The recorded plays only hold orbs met the matching way (the same either way). A sideways one: as before, against the
  // player's gravity. GDLM_SPIDERARROW=0 = always against it. UNCHECKED in GD.
  // A spider's teleport, tick by tick (GD plays 2026-12-25: 151575889 ticks 3576-3579, 152755949 5664-5667, 152343286 4069): on its own tick it stands at
  // the new surface with vy 1 towards it, not landed yet; the next tick is a plain step that lands. A pad or a gravity portal met on that next tick takes
  // it from the step (y 0.254 on, its speed kept), not from the surface. A teleport by a held button on landing takes no gravity on its tick.
  // GDLM_SPIDERFLY=0 = landed and at rest from the teleport's tick on
  const SPIDERFLY = ENV.GDLM_SPIDERFLY !== "0";
  const SPIDERARROW = ENV.GDLM_SPIDERARROW !== "0";
  function spiderAim(w, s, b) {
    if (SPIDERARROW && !(b.q & 1)) s.grav = (b.q === 2) !== !!b.o.flipY ? -1 : 1;
    teleport(w, s);
  }

  // GD asks the solids after the pads, so a player a spider pad sends off lands on that very tick (13 of 13 pads onto blocks in GD, 2026-12-26: vy 0, not 1),
  // on the first block his whole box meets on the way, also one his middle has just left (152750722, 4963: 585, not 555). A band's own floor or roof
  // still takes a tick more (114044570, 7247), and so does a block outside the 100-unit rows round where he stood (152688999 4023, 151872047 14168, 151331147 8573, 6592 and 14465, all
  // two rows off or more, 2026-12-29; 30 landings within them at once). A moving block counts where it stood a tick before (139168426 10461-10671, 16 of 16 to 0.001, the lowest one).
  // GDLM_SPPADLAND=0 = a tick later, where the teleport put him; GDLM_SPPADROW=0 = no rows, and no block on the move
  const SPPADLAND = ENV.GDLM_SPPADLAND !== "0", SPPADROW = ENV.GDLM_SPPADROW !== "0";
  // the pads in a spider pad's own cell are met from where he was before it sent him off, those in a later cell from where it put him (Artificial level 139168426 in GD, 2026-12-29,
  // 10448-10671: a blue pad on the roof over the spider pads fires a tick later 16 times of 16 in the same cell, at once the one time in the next; a second spider pad he also stood on
  // is used up with the first in the same cell). GDLM_SPCELL=0 = all from where it put him
  const SPCELL = ENV.GDLM_SPCELL !== "0";
  let spPad = null, spWho = null, spTick = -1, spY = 0;
  function spMeets(w, s, b) {   // 0 = no spider pad this tick, 1 = met, -1 = not
    if (!SPCELL || spWho !== s || spTick !== s.tick) return 0;
    const y = s.y; if (sameCell(w, spPad, b)) s.y = spY; const r = padTouch(s, b) ? 1 : -1; s.y = y; return r; }
  // a spider pad sets the cube straight, 180 upside down and 0 upright, wherever it lands (every one of 40 in GD, 12 levels, 2026-12-29: 157.5 > 180, 103.8 > 180, 263.1 > 0).
  // GDLM_SPPADROT=0 = it keeps its angle
  const SPPADROT = ENV.GDLM_SPPADROT !== "0";
  // ... a second spider pad met on the same tick asks for the rows round where he stood, not where the first put him (CHAOTIC 151677971 in GD, 2026-12-29, 22188). GDLM_TWOPADS=0 = where it put him
  const TWOPADS = ENV.GDLM_TWOPADS !== "0";
  // an upside-down UFO it sends up to a ceiling slope lies on the slope's line on that tick, and its ride counts from there (Force #3 110772842 in GD, 2026-12-30, 16740: 1395.363, and the throw
  // at the end 4.129; a tick later 3.941). ONE sighting; other modes UNMEASURED, left a tick later. GDLM_PADCEIL=0 = the UFO too
  const PADCEIL = ENV.GDLM_PADCEIL !== "0";
  function padOnCeil(w, s, h) {
    if (!PADCEIL || s.mode !== "ufo" || s.grav !== -1 || s.mini) return false;
    for (const b of nearDyn(w, s, near(w, s.x), true)) {
      if (b.kind !== "slope" || !b.ceil || !(b.down > 0) || s.x <= b.x0 || s.x >= b.x1) continue;
      const bot = slopeBottom(b, s.x, undefined, true); if (bot === null || Math.abs(s.y + h - bot) > 10) continue;
      s.y = bot - h; s.vy = 0; s.grounded = true; s.cslRise = b.rise; s.cslY0 = b.y0; s.cslXe = b.x1; s.riseT = s.tick; return true;
    }
    return false;
  }
  function spiderPadLand(w, s, from, pad) {
    if (SPPADROT && s.mode === "cube") s.rot = s.grav < 0 ? 180 : 0;
    if (spWho !== s || spTick !== s.tick) { spPad = pad; spWho = s; spTick = s.tick; spY = from; } else if (TWOPADS) from = spY;
    if (!SPPADLAND) return;
    if (s.dead || s.vy === 0) return;
    const h = halfOf(s), g = s.grav; let y = null;
    for (const b of nearDyn(w, s, near(w, s.x), true)) {
      if (b.kind !== "solid" || b.x1 <= s.x - h || b.x0 >= s.x + h) continue;
      const rise = b.dyn ? blockRise(w, s, b) : 0;
      if (SPPADROW ? w.ySec && Math.abs(yCell(b.o.y + (b.my || 0)) - yCell(from)) > 1 : Math.abs(rise) > 1e-4) continue;
      const rest = (g === 1 ? b.y1 + h : b.y0 - h) - (SPPADROW ? rise : 0);
      if ((rest - s.y) * g < -0.001 || (rest - from) * g > 10) continue;
      if (y === null || (rest - y) * g > 0) y = rest;
    }
    if (y !== null) { s.y = y; s.vy = 0; s.grounded = true; }
    else if (padOnCeil(w, s, h)) return;
    else if (g === 1 && s.y === h && !isFinite(s.ceilY)) { s.vy = 0; s.grounded = true; }
  }

  // the objects a step looks at: near him, moving ones where they are now
  // ... and one a trigger locks to the player's x goes with him on the same tick: Yatagarasu 28220417 in GD, 2026-12-28, tick 324, a saw 5 ticks sooner than a tick behind
  // him. GDLM_LOCKNOW=0 = a tick behind
  const LOCKNOW = ENV.GDLM_LOCKNOW !== "0";
  function stepObjs(w, s, sp) {
    if (LOCKNOW && s.lockAt && w.trig && w.trig.lock && w.trig.lock.some(t => t.lockX && s.lockAt[t.k] && s.lockAt[t.k].length <= 2)) { const dx = (s.dir || 1) * sp.x * C.DT; LOCKDX = LOCKSTEPX && (!s.prev || Math.abs(s.x - s.prev[0]) < 3.4) ? 0 : dx; const L = nearDyn(w, s, near(w, s.x, s.y, SECAFTER ? s.x + dx : s.x)); LOCKDX = 0; return L; }
    return nearDyn(w, DYNFRAME && (s.tick & 3) ? Object.assign(clone(s), { tick: s.tick + 1 - (s.tick & 3) }) : s, near(w, s.x, s.y, SECAFTER ? s.x + (s.dir || 1) * sp.x * C.DT : s.x));
  }
  // a spider orb's (or a spider's own) teleport happens before the tick's collisions, which are asked of the section rows he is in now: he meets a pad or a
  // block there on the same tick (143490003, 1061: a pink pad at once; 152826956, 3201; 152750722, 4573). GDLM_TPROWS=0 = the rows he left, until the next tick
  const TPROWS = ENV.GDLM_TPROWS !== "0";
  // GD's own order for a spider's press on the ground: an orb it touches takes the press, no teleport (143490003, 2276; 152755949, 8464). The sim's
  // own step already did it so; a recorded play's early teleport (spNow) now asks the same.
  // GDLM_ORBFIRST=0 = it teleports all the same
  const ORBFIRST = ENV.GDLM_ORBFIRST !== "0";
  // a wave just past a rising slope's top dies when the back corner of its box is that deep in the slope (Stalemate Redux 37398911 in GD, 5136: 1.38 deep; Blast
  // Processing's plan clears 0.4 deep; the cut between is a guess). GDLM_WAVEBACK=0 = never
  // ... the big one from 0.78 deep (Digital Descent 37456092 in GD, 2027-01-01, 11625: 0.87 deep past a 1:2 slope's peak, upside down, dead; on one play from each of 130 levels with a big
  // wave it lives at 0.60, 0.61, 0.66 and 0.69 deep, all 45 degrees). ONE death. GDLM_WAVEBACKLOW=0 = 1 deep
  const WAVEBACK = ENV.GDLM_WAVEBACK === undefined ? 1 : +ENV.GDLM_WAVEBACK, WAVEBACKBIG = WAVEBACK && (ENV.GDLM_WAVEBACKLOW !== "0" ? Math.min(WAVEBACK, 0.78) : WAVEBACK);
  // the same for a mini wave, its limit cut to its size (Inferno #4 57066554, 7072: 0.89 deep past a 2:1 peak and dead; no recorded mini wave lives with over 0.2). GDLM_WAVEBACKMINI=0 = 1 deep for it too
  const WAVEBACKMINI = ENV.GDLM_WAVEBACKMINI !== "0";
  // a UFO's head goes through a one-way / breakable block (143), as the cube's does (Supreme Lab Factory 126113673 in GD, 5629, mini); a ship is stopped by it (27973097, 11160). GDLM_FLYONEWAY=0 = it stops
  const FLYONEWAY = ENV.GDLM_FLYONEWAY !== "0";
  // ... but a passable block (key 134) lets every flying player up through it, the ship too: NOT seen in GD yet, read off Society 127323087, whose only way on at x 33465 is a ship thrown up through
  // one by a green orb (cubes going through them: 151677971, 4638; 143490003, 16132). GDLM_PASSFLY=0 = it stops the ship
  const PASSFLY = ENV.GDLM_PASSFLY !== "0";
  // an upside-down ship pushed up along a rising floor slope keeps its own speed on it, held too, as the upright one under a ceiling slope does; the launch at the end only
  // makes it faster (Bloodbath 10565740 in GD, 1777-1786).
  // GDLM_SHIPKEEPUD=0 = no speed on it with the button down
  const SHIPKEEPUD = ENV.GDLM_SHIPKEEPUD !== "0";
  // a ship is put on a slope that rises ahead of it from its box's front on, on the line drawn on before the foot, up to 17 under it, as the UFO is; upside down the same
  // (under a ceiling slope that falls ahead), and there it keeps its own speed, 2 at least held and 0 let go (Fexty 25449475 in GD, 4254-4276, the two ships of a dual).
  // GDLM_SHIPDEEP=0 = from the foot on, and at the slope's speed upside down
  const SHIPDEEP = ENV.GDLM_SHIPDEEP !== "0";
  // the upright one too while it flies up (Chaos #3 26897899 in GD, 2026-12-28, 3324: let go, 14 before a 1:2 one, 0.2 over its line); not with its middle over the slope's top (Fexty 25449475, 4254).
  // GDLM_SHIPFOREUP=0 = from the slope on
  const SHIPFOREUP = ENV.GDLM_SHIPFOREUP !== "0";
  // an upside-down ball too (108855943 in GD, 2025-2027, a 2:1 one: on its line, drawn on, from the tick its box is over the slope's start). GDLM_BALLFORE=0 = from its foot on
  const BALLFORE = ENV.GDLM_BALLFORE !== "0";
  // ... falling too, the UFO as well, mini or not (World #1 83313115 in GD, 2027-01-01, 15745: a UFO at -4.35, 4.6 deep; ships 75191065 8225 and 76421638 13297, minis 10565740 3846, 26681070 3440: put on the line in
  // all 11 first touches of the plays). The falling ship once seen passing one (27786218, 5121) had the slope 50 over it by then. GDLM_FOREDOWN=0 = a rising full-size ship alone
  // A full-size one's ride counts from his foot point on: the throw at the end is 20 ticks' worth, not 21 (Fexty 25449475, 4257-4278: -8.573); a mini one's from the touch (Bloodbath 10565740, 3846-3863: -8.384, 17).
  // Or the tick that makes him mini half way is the one not counted: Fexty's ship shrinks at 4277 (OPEN).
  const FOREDOWN = ENV.GDLM_FOREDOWN !== "0"; let foreS = null, foreT = -1;
  const shipFore = (s, b, h, m) => { const dn = FOREDOWN && s.grav === 1; if (!(SHIPDEEP && (m === "ship" || dn && m === "ufo" || BALLFORE && m === "ball" && s.grav === -1) && (s.grav === -1 || SHIPFOREUP && (dn || s.vy > 0) && s.y < b.y1) && (dn || !s.mini) && b.down > 0 && s.x + h > b.x0 && s.y + h <= b.y1 + C.SNAP + 2)) return null;
    const px = s.x + h * Math.tan(Math.atan(b.rise) / 2); if (px >= b.x0) return null; if (dn && s.vy <= 0) { foreS = s; foreT = s.tick; } return b.y1 - (px - b.x0) * b.rise; };
  // a gravity pad a wave meets on a D-tiled face turns it before the face is asked, so the face does not hold it back that tick (Sakupen Circles 76962930 in GD, 6735:
  // a held mini wave under a roof, the blue pad on it: 3.9 into the roof, then away). GDLM_PADTURN=0 = the face first
  const PADTURN = ENV.GDLM_PADTURN !== "0";
  const wavePad = (s, objs, b) => touching(s, b) && objs.some(p => p.kind === "pad" && p.d.act === "blue" && !spent(s, p) && touching(s, p));
  // a falling UFO a ceiling slope presses down into a floor slope that climbs ahead is not held by that one: it goes on down the upper line at its own speed and dies as its middle gets to the lower line
  // (World #1 83313115 in GD, 2027-01-01, 15757-15762, two 45-degree slopes: alive 4.1 over the line, dead where the next step has it 0.1 over; the limit 2 between them is a guess). ONE death. GDLM_UFOPINCH=0 = it stands on the lower one
  const UFOPINCH = ENV.GDLM_UFOPINCH !== "0";
  const ufoPinch = (s, b, objs, h, m) => { if (!UFOPINCH || m !== "ufo" || s.grav !== 1 || !(b.up > 0) || s.vy >= 0 || s.x <= b.x0 || s.x >= b.x1) return false;
    for (const q of objs) { if (q.kind !== "slope" || !q.ceil || !(q.down > 0) || s.x + h <= q.x0) continue; const px = s.x + h * Math.tan(Math.atan(q.rise) / 2); if (px > q.x1) continue;
      const y = q.y1 - (px - q.x0) * q.rise - h; if (s.y < y - 0.05 || s.y > y + C.SNAP + 2) continue;
      if (y - b.y0 - (s.x - b.x0) * b.rise < 2) { s.dead = true; s.why = "slope"; s.killer = b.o; } return true; }
    return false; };
  // a ship squeezed down a tunnel between a falling ceiling slope and a falling floor slope keeps its own speed, and on the floor slope the tick after the ceiling
  // threw it down it has none (Fexty 25449475 in GD, 3777-3792). GDLM_SHIPTUNNEL=0 = the floor slope's speed
  const SHIPTUNNEL = ENV.GDLM_SHIPTUNNEL === undefined ? 1 : +ENV.GDLM_SHIPTUNNEL;
  // an orb met in the tick a size portal changes the player is met at the size before it, as the portals are (Acheron 73667628 in GD, 3153: a mini cube made big
  // a unit and a half short of a pink orb takes it a tick later). GDLM_ORBSIZE0=0 = at the new size
  const ORBSIZE0 = ENV.GDLM_ORBSIZE0 !== "0";
  const orbTouchOld = (x, y, rot, s, b) => { s.mini = !s.mini; const r = orbTouch(x, y, rot, s, b); s.mini = !s.mini; return r; };   // ... nor by the touch left over from it
  function orbTouchP(w, x, y, rot, s, b) {
    if (lagging(w, s, b)) y += lagOf(w, s, b, false);
    if (!ORBSIZE0 || s.mini0 === undefined || s.mini0 === s.mini) return orbTouch(x, y, rot, s, b);
    return orbTouchOld(x, y, rot, s, b);
  }
  // two orbs touched at once: the press goes to the one he has been touching longest, not to the first in the level's order (Silent Club 462797 in GD, tick 6136:
  // a ball in a blue orb since long before it reached the yellow one takes the blue). GD keeps the orbs he touches in a list, new ones at its end; two met on
  // one tick stand in the level's order (stacked orbs: yellow, pink, blue). GDLM_ORBSEEN=0 = the level's order always
  const ORBSEEN = ENV.GDLM_ORBSEEN !== "0", NOORBS = [];
  // ... GD's walk, that is: its 100-unit cells, then the level's order in one, not from left to right (GRIEF 149992717 in GD, 2026-12-29, 11496: of two pink orbs met on one tick, 30 apart,
  // the right one, earlier in the level, is spent, and the next press finds nothing). GDLM_ORBWALK=0 = from left to right
  const ORBWALK = ENV.GDLM_ORBWALK !== "0";
  function seenOrbs(s, objs, takes) {
    let now = null; for (const b of objs) if (b.kind === "orb" && takes(b)) (now = now || []).push(b.i);
    if (!now) return NOORBS;
    if (ORBWALK && now.length > 1) { const at = new Map(objs.map(b => [b.i, cellOf(b)])); now.sort((p, q) => at.get(p) - at.get(q) || p - q); }
    const old = s.seen; if (!old || !old.length) return now;
    return old.filter(i => now.includes(i)).concat(now.filter(i => !old.includes(i)));
  }
  // not: the toggle orb this press went to already (a multi-activate one is never spent: Avernus 89496627 in GD, 2026-12-28, tick 418). GDLM_TOGGLEONCE=0 = it could take the press twice
  const TOGGLEONCE = ENV.GDLM_TOGGLEONCE !== "0";
  const firstSeen = (s, objs, takes, not) => { for (const i of s.seen) { const b = objs.find(o => o.i === i); if (b && !(TOGGLEONCE && b === not) && takes(b)) return b; } return undefined; };
  // a spider pad met on the tick the button goes down acts first, the press turns him back after it (CHAOTIC 151677971 in GD, 2026-12-29, 22188-22190). GDLM_PADHERE=0 = the press first
  // ... and a pad that throws him: he is in the air then and the press does nothing (Plasma Pulse Finale 38655495 in GD, 2027-01-02, play 385, 19354: a mini spider upside down, a red pad, -9.600). GDLM_PADTHROW=0 = the press first
  const PADTHROW = ENV.GDLM_PADTHROW !== "0";
  const PADHERE = ENV.GDLM_PADHERE !== "0", padHere = (s, objs) => PADHERE && objs.some(b => b.kind === "pad" && (b.d.act === "spider" || PADTHROW) && !s.used.includes(b.i) && touching(s, b) && padHit(s, b));
  // a portal of another mode met on the tick the button goes down turns the spider first: the press is the new mode's, a cube jumps on it (Portal #2 62995779 in GD, 2026-12-30, 12266: the simulation's spider
  // went up past the cube portal). GDLM_MODEHERE=0 = he teleports first
  const MODEHERE = ENV.GDLM_MODEHERE !== "0", modeHere = (s, objs) => MODEHERE && objs.some(b => b.kind === "mode" && b.d.mode !== "spider" && !s.used.includes(b.i) && touchingP(s, b));
  // ... and a size portal met on that tick sizes him before he goes: he stands at the new place at his new size, and what waits there acts a tick later (Abyss of Darkness 49896559 in GD, 2026-12-31, 15808:
  // the simulation's spider got big only at the new place, met the pink pad there a tick late and teleported on the next press). ONE sighting. GDLM_SIZEHERE=0 = he teleports at the old size
  const SIZEHERE = ENV.GDLM_SIZEHERE !== "0", sizeHere = (s, objs) => { if (SIZEHERE) for (const b of objs) if (b.kind === "size" && b.d.mini !== !!s.mini && !s.used.includes(b.i) && touchingP(s, b)) { s.used.push(b.i); s.mini = b.d.mini; return; } };
  // ... a speed portal there the same: its speed holds from the next tick, though he is gone from it (Water #3 81764520 in GD, 2027-01-01, 25692: a stack of three, he reaches the one at his old place on
  // the tick he goes). One he had met only at the new place waits a tick (6 plays). GDLM_SPEEDHERE=0 = he goes first
  const SPEEDHERE = ENV.GDLM_SPEEDHERE !== "0", speedHere = (s, objs) => { if (SPEEDHERE) for (const b of objs) if (b.kind === "speed" && !s.used.includes(b.i) && touchingT(s, b)) speedPortal(s, b); };
  // A spider's tap acts after the tick's move, and GD has by then fired what that move crossed: an options trigger (2899) that switches the
  // controls off takes the tap with it (Gauntlet of Spider #3 133405788 in GD, run18zl, 2496: crossed at y 1605.46 in turned play, the button
  // down, no teleport, the spike ahead hit). and one while they are off is none (run18zn, 2500). GDLM_SPCTL=0 = the tap goes first
  const SPCTL = ENV.GDLM_SPCTL !== "0";
  const ctlCut = (w, s) => { const T = w.trig; if (!SPCTL || !T) return false; if (s.noCtl) return true; const B = (w.base || w).trig, Q = B && B.queue, cut = t => t && t.kind === "options" && t.ctl > 0 && !(s.off && t.groups.some(g => s.off[g]));
    if (!Q) { for (let i = s.tp || 0; i < T.byX.length && T.byX[i].x <= s.x; i++) if (cut(T.byX[i])) return true; return false; }
    const ch = s.ch || 0, L = Q.chans.get(ch), rev = ((s.crev || 0) >> ch) & 1, vert = (s.hd || 0) >= 2, [wx, wy] = worldXY(s), ref = vert ? wy : wx;
    if (L) for (let i = (s.cq && s.cq[ch]) || 0; i < L.length; i++) { const e = L[i], p = vert ? e.py : e.px; if (!rev ? ref < p : p < ref) break; if (e.r) break; if (cut(T.list[e.k])) return true; }
    return false; };
  const spiderNow = (w, s, m, objs, py0) => { if (m !== "spider" || s.dead || ctlCut(w, s) || orbHere(s, objs) || padHere(s, objs) || modeHere(s, objs) || spikeFirst(w, s, objs, py0) || wallFirst(s, objs, py0)) return false; speedHere(s, objs); sizeHere(s, objs); s.y = py0; teleport(w, s); s.act = "teleport"; s.spT = s.tick + 1; if (HOLD_DEAD) s.hDead = true; return true; };
  function orbHere(s, objs) {
    // ... one he left on this very tick too, as for every press (Cougar Ambush 145226559 in GD, 2026-12-28, 8252). GDLM_ORBLEFT=0 = only one he still touches
    return ORBFIRST && objs.some(b => b.kind === "orb" && !spent(s, b) && (orbTouch(s.x, s.y, s.rot, s, b) || ORBLEFT && s.prev && orbTouch(s.prev[0], s.prev[1], s.rot, s, b)));
  }

  // ...but a robot's held button is spent by it, as by every orb: he does not jump where he lands (63521554 in GD, 2026-12-26, tick 13651; two
  // robots after a yellow and a blue orb the same, where 290 cubes jump). GDLM_TOGGLEROBOT=0 = he jumps
  const TOGGLEROBOT = ENV.GDLM_TOGGLEROBOT !== "0";
  // a held button takes an orb the walk meets before a mode portal on the same tick still in the old mode, and the portal then does its part to that throw (Abyss of Darkness 49896559 in GD,
  // 2026-12-31, 28528, player 2: an upside-down cube, a red orb and a ship portal, 15.76 halved to -7.88; ours left the orb to the ship, which takes none held). A wave or ship takes none.
  // ONE sighting. GDLM_ORBBEFORE=0 = the orb waits a tick, for the new mode
  const ORBBEFORE = ENV.GDLM_ORBBEFORE !== "0";
  function orbBefore(w, s, rest, p) {
    if (!ORBBEFORE || s.mode === "wave" || s.mode === "ship") return;
    for (const b of rest) { if (b === p) return; if (b.kind === "orb" && b.d.act !== "toggle" && !spent(s, b) && orbTouch(s.x, s.y, s.rot, s, b)) { useOrb(w, s, b); return; } }
  }
  // a gravity trigger (2066) in the group a toggle orb calls counts from the orb's own tick, a time warp in it from the one after (Haunted Gauntlet #2 110398067 in GD, 2026-12-31, 7162: a red orb on
  // the same spot throws a robot at 13.594, then 13.537 = 0.3 of the 0.19 a tick). ONE sighting. GDLM_RINGGRAV=0 = from the tick after
  const RINGGRAV = ENV.GDLM_RINGGRAV !== "0";
  const ringGrav = (w, s, t) => { if (RINGGRAV && (t.on || t.spawnOnly)) for (const u of w.trig.byGroup.get(t.group) || []) if (u.kind === "gravmod" && !u.p2only && !(s.off && u.groups.some(g => g !== t.group && s.off[g]))) s.gmod = u.gmod; };
  // a teleport (747) a toggle orb switches on takes him in the orb's own tick when he is in it (Haunted Gauntlet #2 110398067 in GD, 2026-12-31, 9859: both on one spot; at 1995.000, vy kept, a tick
  // before ours). ONE sighting. GDLM_RINGTELE=0 = the tick after
  const RINGTELE = ENV.GDLM_RINGTELE !== "0";
  const ringTele = (w, s, t) => { if (!RINGTELE || !t.on || t.spawnOnly) return; const B = w.base || w;
    if (!t.tele) t.tele = B.items.filter(b => b.kind === "teleport" && b.o.id === 747 && b.groups && b.groups.includes(t.group));
    if (t.tele.length) teleAfter = [s, t]; };
  // the slope he rode when the tick began, whatever another slope at the same place has done to him since in this tick: a ship whose point passes the top of a 45-degree slope is held at that top and thrown off it,
  // although a 1:2 slope under it was looked at first (76962930 in GD, 2026-12-31, 8156-8157: 315.000 at 0, then 8.340 = the 1:1 launch at 3x; the sim slid it down onto the 1:2 line). ONE sighting, the ship's; the
  // other modes left alone. GDLM_RODEFIRST=0 = the last slope looked at
  const RODEFIRST = ENV.GDLM_RODEFIRST !== "0"; let rodeI, rodeOn = false, turnedNow = false;   // (rodeOn: he was on a slope when the tick began)
 
  const rodeIt = (s, b) => s.slopeI === b.i || RODEFIRST && s.mode === "ship" && rodeI === b.i;
  let teleAfter = null;   // ... once the step has moved him (stepRing)
  // a pad a toggle orb switches on, itself or by the toggle triggers it calls, throws him in the orb's own tick when he is in it, after the jump of that press (Amethyst 119550490 in GD, 2027-01-02, 4771: a stack of
  // pink pads, 10.400 at once; ours a tick later, 0.13 higher for it). ONE sighting. GDLM_RINGPAD=0 = the tick after
  const RINGPAD = ENV.GDLM_RINGPAD !== "0"; let padAfter = null;
  const ringPad = (w, s, t) => { if (!RINGPAD) return; if (!t.pads) { const B = w.base || w, G = new Set(); if (t.on && !t.spawnOnly) G.add(t.group); else if (t.spawnOnly) for (const u of w.trig.byGroup.get(t.group) || []) if (u.kind === "toggle" && u.on && !u.delay) G.add(u.group);
      t.pads = G.size ? B.items.filter(b => b.kind === "pad" && b.groups && b.groups.some(g => G.has(g))) : []; t.padG = G; }
    if (t.pads.length) padAfter = [s, t]; };
  const padsNow = (w, s) => { const [q, t] = padAfter; padAfter = null; if (q !== s || s.dead) return; for (const b of t.pads) if (!spent(s, b) && !b.groups.some(g => !t.padG.has(g) && s.off && s.off[g]) && b.groups.some(g => s.off && s.off[g]) && touching(s, b)) usePad(w, s, b); };
  // ... and the walk goes on from there: a gravity portal at its exit that comes after it turns him on that tick (Plasma Pulse Finale 38655495 in GD, 2027-01-02, 19233: a mini spider out at 633.00 with
  // 2.214 = half his speed; ours a tick later, 3.99 apart at a saw 80 ticks on). ONE sighting, gravity portals only. GDLM_RINGTELEGRAV=0 = the tick after
  // ... and a size portal there (Amethyst 119550490 in GD, 2027-01-02, play 384, 9231: a mini ship out at 63.00 with 9.085, full size at once, so 8.000 and 1.8 up the next tick; ours 9.186, 0.27 too high). GDLM_RINGTELESIZE=0 = the tick after
  const RINGTELESIZE = ENV.GDLM_RINGTELESIZE !== "0";
  const RINGTELEGRAV = ENV.GDLM_RINGTELEGRAV !== "0", teleGrav = (w, s) => { if (!RINGTELEGRAV || s.tpAt !== s.tick || s.dead) return; for (const b of nearDyn(w, s, near(w, s.x), true)) if ((b.kind === "gravity" || RINGTELESIZE && b.kind === "size" && b.d.mini !== !!s.mini) && !spent(s, b) && tpAfter(w, s, b) && touchingP(s, b)) { s.used.push(b.i); if (b.kind === "size") s.mini = b.d.mini; else gravityPortal(s, b); } };
  const stepRing = (w, s, inp) => { teleAfter = padAfter = null; freshNow = !!inp.press && s.grounded; if (s.mode !== "cube" || s.grav !== 1) s.upT = s.tick; rodeI = s.slopeI; rodeCsl = s.cslXe; rodeTicks = s.slT || 0; rodeOn = s.onSlope; turnedNow = !!s.act && s.act.startsWith("gravity portal"); const r = stepOne(w, s, inp); if (padAfter !== null) padsNow(w, s); if (teleAfter !== null) { const [q, t] = teleAfter; teleAfter = null; if (q === s && !s.dead) for (const b of t.tele) if (!s.used.includes(b.i) && !b.groups.some(g => g !== t.group && s.off && s.off[g])) teleportsOf(w, s, b, s.vy); if (q === s) teleGrav(w, s); } return r; };
  function useOrb(w, s, b) { s.lb = 0;
    // a toggle orb (1594): no motion; its trigger (readTriggers "ring") fires on the next tick's trigger walk. The press is not
    // spent on it: GD 2.2 clears m_stateRingJump after a custom ring (PlayerObject, m_enable22Changes), so a cube on the
    // ground still jumps on the same press (UNCHECKED in GD)
    if (b.d.act === "toggle") { s.used.push(b.i); s.ring = false; s.act = b.d.name;
      const t = w.trig && w.trig.ringOf && w.trig.ringOf.get(b.i); if (t && !(s.fired && s.fired[t.k] !== undefined)) { s.pend = (s.pend || []).concat([RINGSOON ? [s.tick, t.k, 0, undefined, 1] : [s.tick, t.k]]); ringGrav(w, s, t); ringTele(w, s, t); ringPad(w, s, t); }
      return; }
    // a teleport orb (3027): the player goes to group 51's object, speed kept, no jump (objects.js; UNCHECKED in GD)
    if (b.d.act === "tport") { s.used.push(b.i); s.ring = false; s.act = b.d.name;
      if (ENV.GDLM_TPORB === "0") return;
      const P = b.o.props || {}, g = +P["51"] || 0, B = w.base || w;
      if (!g) return;
      if (!B.tpTargets) { B.tpTargets = new Map(); for (const o of B.objects) for (const q of groupsOf(o)) if (!B.tpTargets.has(q) && o.id !== 2902) B.tpTargets.set(q, o); }
      const tg = B.tpTargets.get(g);
      if (!tg || tg === b.o) return;
      const [ox, oy] = objNow(w, s, tg), [tu, tv] = s.hd ? toF(s.hd, ox, oy) : [ox, oy];
      const px0 = s.x, py0 = s.y; s.x = tu; s.y = tv; tpIgnore(s, b.o, px0, py0); s.grounded = false; s.onSlope = false; s.tpd = (s.tpd || 0) + 1; teleportOptions(s, b.o, false, tg);
      return; }
    const d = b.d, sp = SPEEDS[s.sp], ship = s.mode === "ship";
    // ball and spider take a ring's launch x 0.7 (the pink one from 0.77, not 0.72): gdsolver,
    // GD stores 3.1304 for a ball's blue ring and 6.0263 for its pink one
    const rolls = s.mode === "ball" || s.mode === "spider", post = rolls ? 0.7 : s.mode === "swing" && SWINGORB ? 0.6 : 1;
    // the swing takes every ring x 0.6, as its pads: 152685340 in GD (2026-12-25, ticks 10100 and 11200), a green orb at 3x threw it at 6.738 =
    // 0.6 x 11.23, and the orb lab's yellow / pink / red heights (2026-11-29: 73 / 45 / 126). Its blue orb is by the same rule, unmeasured.
    // GDLM_SWINGORB=0 = the cube's full throw, and no throw past 8
    const mul = ship && d.shipMul !== undefined ? d.shipMul : s.mode === "ufo" && d.ufoMul !== undefined ? d.ufoMul
              : rolls && d.ballMul !== undefined && !(s.mode === "spider" && ENV.GDLM_SPIDERORB !== "old") ? d.ballMul : d.mul;
    // ...the SPIDER takes the pink orb at the cube's 0.72 (Fingerdash in GD, probe play 2026-12-12, step 10240: vy 5.635 =
    // 0.7 x 0.72 x 11.18; the ball's 0.77 gave 6.026). GDLM_SPIDERORB=old = the ball's
    // ...but the red orb and the black orb do set it (ringJump: RedJumpRing -> m_isAccelerating, and the drop; 2.2081 decompile
    // PlayerObject.cpp), as the red pad does. GDLM_RINGACC=0 = no orb sets it.
    if (AIRSPIN && s.mode === "cube") { orbSpin = s; orbSpin0 = s.spin; s.spin = d.act === "blue" ? s.grav * spinOf(s) : ORBSPIN && d.act !== "dash" && d.act !== "spider" ? (d.act === "green" ? -s.grav : s.grav) * spinOf(s) : undefined; }
    else if (SPINKEEP && s.mode === "ball" && d.act !== "dash") { ballBy = s; ballPad = false; }
    if (BLUESLOPE && d.act === "blue" && s.mode === "cube" && !s.mini && s.grav === 1 && s.onSlope && s.slopeRise > 0) { s.flS = s.slT || 0; s.pin = 2; }
    s.used.push(b.i); if (BLUELAND && d.act === "blue" && s.mode === "cube") s.wasG = false; s.ring = false; s.grounded = false; s.onSlope = false; s.thrO = d.act === "jump" || undefined; s.boost = !CAP_BOOST || (RING_ACC && (b.o.id === 1333 || d.act === "black"));
    // an orb gives no exemption from the fliers' speed cap: GD's ringJump sets +0xa24, not the cap's +0x95a (gdsolver
    // ringJumpWrites / updateJump clampTail). MEASURED 2026-12-03, Sakupen Circles probe run, step 1893-1894: an upside-down
    // ship's yellow orb -11.42, then -8.000 the next tick; the sim kept -11.5. GDLM_CAPBOOST=old = orbs exempt it.
    s.act = d.name;
    // the hold is spent (GD clears m_jumpBuffered): a ring taken as a ball / swing / spider (jump, pink, red, blue, green,
    // and the black drop as ball / swing), and a spider orb in any mode (gdsolver ringJumpWrites, read from ringJump 0x4f6f50)
    if (HOLD_DEAD && (d.act === "spider" || ((s.mode === "ball" || s.mode === "swing" || s.mode === "spider") && d.act !== "dash" && (d.act !== "black" || s.mode !== "spider")))) s.hDead = true;
    const mf = MF(s);
    // GD's ring table by mode (ringJump, 2.2081 decompile; Fingerdash in GD, probe play 2026-12-12, step 12716: a robot's red
    // orb gave vy 14.310 = 1.28 x 11.18, the sim 15.428): yellow x 0.9 as a robot; red 1.28 robot, 1.34 ball, 1.0 spider,
    // 1.02 UFO (mini 1.36), mini ship 1.4. The spider's 1.0 was wrong: Golden Haze in GD (2026-12-25, tick 3729) left a red orb at 10.487 =
    // 0.7 x 1.34 x 11.18, as the ball does (no main level has a spider on a red orb). GDLM_SPIDERRED=1 = the old 1.0. A ring also ends the robot's hover (GD sets m_touchedPad). GDLM_RINGTABLE=old = off
    let jmul = mul;
    if (ENV.GDLM_RINGTABLE !== "old" && d.act === "jump") {
      const M = s.mode;
      if (b.o.id === 36 && M === "robot") jmul = 0.9;
      else if (b.o.id === 1333) jmul = M === "robot" ? 1.28 : M === "ball" ? 1.34 : M === "spider" ? SPIDER_RED : M === "ufo" ? (s.mini ? 1.36 : 1.02) : M === "ship" ? (s.mini ? 1.4 : 1) : mul;
      if (M === "robot") s.robotLet = true;
    }
    if (d.act === "jump") s.vy = s.grav * q3(sp.yStart * jmul) * post * mf;
    else if (d.act === "blue") { s.vy = s.grav * orbRound(sp.yStart * mul * mf); flip(s); s.lflip = true; s.vy *= post; }
    else if (d.act === "green") { flip(s); s.lflip = true; s.vy = s.grav * orbRound(sp.yStart * (ship ? mul : 1) * post * mf); }
    else if (d.act === "black") { dropUp = s.mode === "spider" && s.vy * s.grav > 2 * C.SHIP_G && SPIDER_DROP > C.MAX_FALL ? s : null; s.vy = -(ship ? 14 : s.mode === "ufo" ? UFO_DROP : s.mode === "spider" ? SPIDER_DROP : C.MAX_FALL) * s.grav; if (BLACKLAND && s.mode === "cube") s.wasG = false; }
    else if (d.act === "dash") { if (d.flip) { flip(s); s.lflip = true; } s.dashing = true; s.dashAngle = (b.o.rot || 0) * Math.PI / 180; s.dashDeg = (b.o.rot || 0) + (b.o.flipX ? 180 : 0); s.vy = 0; }
    else if (d.act === "spider") spiderAim(w, s, b);
  }
  const padRoll = s => (s.mode === "ball" || s.mode === "spider" || s.mode === "swing" ? 0.6 : 1);
  const PAD_SIDE = ENV.GDLM_PADSIDE !== "0";   // a blue pad on its side faces by its rotation's half (usePad)
  // a pad with key 117 ("reverse") turns the player who takes it to run the other way, from the tick after (Astro 139882519 in GD, 2026-12-30, 10606 and 10635: player 2 alone, back for 29 ticks, then on
  // again 61 behind player 1). Orbs with the key, a single player on one UNMEASURED. GDLM_PADREVERSE=0 = he runs on
  const PADREVERSE = ENV.GDLM_PADREVERSE !== "0", padTurn = (s, b) => { if (PADREVERSE && b.o.props && b.o.props["117"] === "1") s.dir = -(s.dir || 1); };
  function usePad(w, s, b) {
    const d = b.d;
    if (d.act === "blue") {
      // which way it faces: upright, turned half a turn, or flipped (key 5) to hang from a ceiling
      const fy = !!b.o.flipY;
      let facingUp = (b.q === 0 && !fy) || (b.q === 2 && fy), facingDown = (b.q === 2 && !fy) || (b.q === 0 && fy);
      // a blue pad turned on its side (q 1 / 3) faces up or down by which half its rotation falls in: down for 90 < rot < 270
      // (Water #4 in GD, ladder starts lab 2026-12-13: a blue pad turned 266 at the start teleport's exit flips the
      // upside-down cube back to normal with vy -6.4; the sim took it as facing neither way and kept the cube upside down).
      // gravBumpPlayer is not in the decompile; the half-turn rule is fitted on that one pad. GDLM_PADSIDE=0 = no effect.
      if ((b.q & 1) && PAD_SIDE) { const r = (((b.o.rot || 0) % 360) + 360) % 360, dn = (r > 90 && r < 270) !== fy; facingUp = !dn; facingDown = dn; }
      if (!((facingUp && s.grav === 1) || (facingDown && s.grav === -1))) return;
      if (AIRSPIN && s.mode === "cube") s.spin = s.grav * spinOf(s);
      if (HOVERPAD && s.mode === "robot" && s.hover < C.ROBOT_HOVER) s.hover = Math.max(s.hover, C.ROBOT_HOVER - 1);
      padTurn(s, b); s.used.push(b.i); s.act = d.name; s.thrO = undefined; s.vy = s.grav * C.PAD * d.bump * MF(s); flip(s); s.lflip = true; s.vy *= padRoll(s); return;
    }
    if (AIRSPIN && s.mode === "cube") s.spin = undefined;
    else if (SPINKEEP && s.mode === "ball") { ballBy = s; ballPad = true; }
    const jumped = s.act === "jump";
    padTurn(s, b); s.used.push(b.i); s.act = d.name; s.thrO = d.act === "jump" || undefined; s.grounded = false; s.onSlope = false; if (!PADPRESS) s.ring = false; s.boost = true;
    // GD's pad table (GJBaseGameLayer::bumpPlayer, via gdsolver): pink ship 0.35, UFO 0.4, ball/spider
    // 0.7, else 0.65; red ship 0.63 (mini 0.95), UFO 0.6 (mini 0.98), else 1.25; yellow 1. Then x16,
    // x0.8 mini, x0.6 for ball, spider and swing (measured: a ball's yellow pad 9.6, pink 6.72).
    const m = s.mode, rolls = m === "ball" || m === "spider"; s.padG = undefined;
    if (PADROBOT && m === "robot" && !(PADHOVER && jumped && freshNow) && !hoverOn(s)) s.robotLet = true;
    const bump = d.id === 140 ? (m === "ship" ? 0.35 : m === "ufo" ? 0.4 : rolls ? 0.7 : 0.65)
               : d.id === 1332 ? (m === "ship" ? (s.mini ? 0.95 : 0.63) : m === "ufo" ? (s.mini ? 0.98 : 0.6) : 1.25)
               : m === "ship" && d.shipBump !== undefined ? d.shipBump : d.bump;
    if (d.act === "jump") s.vy = s.grav * C.PAD * bump * MF(s) * padRoll(s);
    else if (d.act === "spider") { spiderAim(w, s, b); if (PADAGAIN && m === "spider" && s.hDead) s.padG = s.tick; if (SPPADHOLD) s.hDead = true; }
    // a UFO's YELLOW pad leaves no boost (the UFO's cap applies the next tick), its red pad keeps it: the auto lab's probe
    // logs, v10 a yellow pad 16 -> 8.000 (mini 12.8 -> 9.412) the next tick; v10 a flipped red pad -9.6 and v11 a mini red
    // pad 12.544 keep their speed. Pink and other modes UNMEASURED. GDLM_UFO_PADCAP=old = every pad keeps the boost.
    if (m === "ufo" && d.id === 35 && ENV.GDLM_UFO_PADCAP !== "old") s.boost = false;
    // every pad but the red one leaves no exemption from the fliers' speed cap (GD: PlayerObject::bumpPlayer clears +0x95a,
    // sets it again only for the red pad, type 0x22; gdsolver collide.hpp), so a ship / UFO / swing is capped the next tick
    // (2026-12-03 with the orbs below; GDLM_CAPBOOST=old = every pad keeps it)
    if (CAP_BOOST && d.act === "jump" && d.id !== 1332) s.boost = false;
  }

  // Mode portals. A flying mode's portal (and ball, spider) sets a band: floor = the 30 grid at
  // or below portal y - H/2 (at least the ground), ceiling = floor + H; H = 300 ship/UFO/wave/swing,
  // 240 ball, 270 spider. Cube and robot portals leave it alone (gdsolver, read from GD's
  // getGroundHeightForMode and checked on 18 portals). A portal of the mode you are in does nothing -- band included: gdsolver injected a wave player at y 600 after lv20's second wave portal (x 4445) in GD and got it back at the FIRST portal's ceiling, 380 at three x (constants.hpp kWaveClamp). A view that seems to move there (GDLM 68, 56.3 s) is the camera, not the band.
  // Entering or leaving a flying mode halves vertical speed.
  const FLY = { ship: 1, ufo: 1, wave: 1, swing: 1 };
  const BAND = { ship: 300, ufo: 300, wave: 300, swing: 300, ball: 240, spider: 270 };
  const FREEY = ENV.GDLM_FREEY !== "0";
  // a ball, robot or spider on the ground that a portal turns into a cube is still on the ground on that tick (the recorded plays' own flag: 192 of 195), so a press jumps at once (Portal #2 62995779 in GD,
  // 2026-12-30, 12267: 11.42 where the simulation's cube waited a tick). GDLM_CUBESTANDS=0 = in the air for a tick
  const CUBESTANDS = ENV.GDLM_CUBESTANDS !== "0", staysDown = (s, to) => !!s.grounded && Math.abs(s.vy) < 0.01 && (CUBESTANDS && to === "cube" && (s.mode === "ball" || s.mode === "robot" || s.mode === "spider") || BALLSTANDS && to === "ball" && s.mode === "cube" && !(s.prev && (s.y - s.prev[1]) * s.grav > 0.01));
  // ... and a cube turned into a ball (every one on a still floor; not one a rising floor lifts: 76421638, 4641), also one that lands on that very tick: with the button down it turns over on the next, though the button is let go in between (Abyss of Darkness 49896559 in
  // GD, 2026-12-30, 13178-13179: 2.683). GDLM_BALLSTANDS=0 = in the air for a tick
  const BALLSTANDS = ENV.GDLM_BALLSTANDS !== "0";
  function enterMode(s, b) {
    const to = b.d.mode;
    // A PORTAL OF THE MODE YOU ARE IN MOVES THE BAND (Evgeni 2026-11-27: "swing/ship/ufo portals in the middle of the
    // gameplay recenter the screen. people put invisible ones to move further in the screens", "maybe some others"): the
    // floor and ceiling are set again around this portal, nothing else changes. UNMEASURED in the probe logs;
    // GDLM_SAME_PORTAL=old = the old rule (ignored)
    // A FREE MODE portal of your own mode gives no band either (Night Slalom's second GD run, 2026-12-22: gates with copies one
    // above the other, the wave touched two of them and flew on past y 480 where the sim held it at a roof, 470; GDLM_FREESAME=0 = old)
    const free = !!BAND[to] && !!b.o.props && String(b.o.props[111]) === "1" && ENV.GDLM_FREEMODE !== "old";
    if (to === s.mode) {
      // one at the height of the last portal still counts where it turns Free Mode on or off (Force #3 110772842: ball portals all at y 120, the one at x 4935 free; its orbs lie at
      // 435 and 495, over the band of 240 the sim kept). UNMEASURED in GD. GDLM_FREEY=0 = ignored
      if (BAND[to] && ENV.GDLM_SAME_PORTAL !== "old" && (s.portalY !== b.o.y || FREEY && free !== !!s.freeMode)) {
        if (free && ENV.GDLM_FREESAME !== "0") freeBand(s, b);
        else { s.floorY = bandLow(b.o, BAND[to]); s.ceilY = s.floorY + BAND[to]; if (ENV.GDLM_FREESAME !== "0") s.freeMode = false; }
        s.portalY = b.o.y;
      }
      return;
    }
    if (C.SIMULATED_MODES.indexOf(to) < 0) { s.dead = true; s.why = to + " mode is not simulated yet"; s.killer = b.o; return; }
    if (CAPIN && to === "ship" && s.mode === "cube" && Math.abs(s.vy) >= CAPNEAR && Math.abs(s.vy) < 15.01 || CAPTHROW && to === "ship" && !s.thrO && s.vy * s.grav < 0) s.capT = s.tick;
    // a cube that rides up a floor slope into a UFO portal is still on the slope: no speed of its own to halve, held at the top and thrown off by the ticks of both (Crimson Planet
    // 45866767 in GD, 2026-12-28, 7639-7641: a mini one on a 2:1 slope at 3x, vy 0, 0, 7.891 = 0.75 x 16 / 24 of the launch). Into other modes UNMEASURED. GDLM_UFOONSLOPE=0 = leaves it at half the slope's speed
    // ... and one that rides down it (Firework 75206202 in GD, 2027-01-01, 16170-16175: on the line of a 1:2 slope at vy 0, on past its foot while his box is over it, to a pad that throws him from there; ONE sighting). GDLM_UFODOWNSLOPE=0 = falls off it at half speed
    const rides = UFOONSLOPE && to === "ufo" && s.mode === "cube" && s.grav === 1 && s.onSlope && (s.slopeRise > 0 || UFODOWNSLOPE); if (rides) { s.vy = 0; if (!(s.slopeRise > 0)) { s.udX = s.x; s.udY = s.y; s.udT = s.tick; s.udUp = false; } }
    modeWas.s = s; modeWas.t = s.tick; modeWas.mode = s.mode; modeWas.vy = s.vy; modeWas.i = b.i;   // for dual (lib/dual.js OLDMODE2)
    if (!!FLY[s.mode] !== !!FLY[to]) s.vy *= 0.5;
    // from one flying mode to another GD halves twice (leaving the one, entering the other): ship -> UFO keeps a quarter
    // (MEASURED 2026-11-26, the user's ToE2 probe log, step 3452: 2.195 -> 0.549); the others UNMEASURED. GDLM_FLY2FLY=old = no change
    else if (FLY[s.mode] && FLY[to] && ENV.GDLM_FLY2FLY !== "old") s.vy *= 0.25;
    const stands = staysDown(s, to); s.mode = to; if (CUBEBY && to === "cube") { cubeBy = s; cubeSpin = s.grav * spinOf(s); } s.grounded = stands; s.onSlope = rides; s.act = b.d.name; s.og = false; s.swingPend = false;
    if (BAND[to] && !BAND[s.mode0 || "cube"]) s.bandT = s.tick;
    s.modeIn = true; s.portalY = b.o.y;   // for dual (lib/dual.js)
    if (BAND[to]) { s.floorY = bandLow(b.o, BAND[to]); s.ceilY = s.floorY + BAND[to]; }
    // FREE MODE (GD 2.2 portal option, key 111 = 1; Dash is the only main level with it: 7 mode portals, with 113 padding / 114
    // easing for the free camera): no floor / ceiling band, the player flies anywhere (the level's ground and the "no flying off
    // into the sky" rule still hold). 2026-11-29: without it Dash's swing (portal at y 123, band 0-300) could never reach the
    // 0.5x / mini / gravity / cube stack at y 345 (block 224.5) and every solve stopped at 232. UNMEASURED in the game;
    // GDLM_FREEMODE=old = the band as before.
    // GDLM_SWINGFREE=1 (experiment, off): a swing has no band. Celebration Station 143564993 in GD, 2026-12-28, 12457: a swing (portal at y 555) falls through 405 to a block at 359. OPEN why
    if (free || to === "swing" && ENV.GDLM_SWINGFREE === "1") freeBand(s, b);
    // in a dual every mode has a band, so a cube or robot portal's free mode counts too (Astro 139882519: a cube portal with key 111 at (15855, 1335), player 2 at 1365; the dual's old roof came back
    // at 990, 375 under him, and every way died at 69.1 %). From the level's own data, UNMEASURED. GDLM_DUALCUBEFREE=0 = the band is back
    else s.freeMode = DUALCUBEFREE && !!s.dualBand && !BAND[to] && !!b.o.props && b.o.props["111"] === "1";
  }
  // the player's box half-size for contact (orbs, pads, portals, hazards); the wave's rect is
  // 10x10 and it dies on a solid only with a 3x3 box (gdsolver); the spider's is 27
  // Mini (gdsolver, lv11): half 9 (spider 8.1, wave 3), launches x 0.8, gravity unchanged on foot;
  // ship/UFO gravity and limits / 0.85, mini UFO flaps to 6.8, mini swing gravity x 1.5.
  const halfOf = s => (s.mode === "wave" ? (s.mini ? 3 : C.WAVE_HALF) : s.mode === "spider" ? (s.mini ? 8.1 : C.SPIDER_HALF) : s.mini ? 9 : 15);
  const MF = s => (s.mini ? 0.8 : 1);
  // flying modes' speed limits (8 up, 6.4 down), skipped while an orb/pad boost is still above 8
  const UFODOWNSLOPE = ENV.GDLM_UFODOWNSLOPE !== "0";
  const UFOONSLOPE = ENV.GDLM_UFOONSLOPE !== "0";
  const FALLHELD = ENV.GDLM_FALLHELD !== "0";
  // ...unless the cube before it had come to its own limit (15): then the ship is caught at the down cap at once, held or not (Bicycle 120432, 11982, and
  // 167264, 18237, held; a cube still gaining speed, or a robot at 15, climbs back as above: 6 plays). GDLM_CAPIN=0 = climbs back
  const CAPIN = ENV.GDLM_CAPIN !== "0";
  // ... or would come to it in the tick (Bloodlust 42584142 in GD, 2026-12-29, 37078: 14.86 at the portal; 14.01 is not enough). GDLM_CAPNEAR=0 = at 15 only
  const CAPNEAR = ENV.GDLM_CAPNEAR !== "0" ? 14.784 : 15 - 1e-6;
  // ... and at the portal only one thrown by a jump orb or pad since it last stood (GD's m_isAccelerating) climbs back; after a jump, a blue pad or orb it is caught at once (Demon #4 27728679 in GD, 2026-12-29,
  // 5397 and 13826: -6.62, -6.65, then -6.4; 75603568, 15112: -6.97 after blue pads; climbing back: 40937291, 6921, a yellow orb, 19862531, 7992, a green one). GDLM_CAPTHROW=0 = whatever threw it
  const CAPTHROW = ENV.GDLM_CAPTHROW !== "0";
  // a UFO a falling floor slope carries down is not held to its top speed: it stays on the line however steep (Thinking Space II 119544028 in GD, 2026-12-30, 10829-10838: a mini one on a 2:1 slope at 3x, 3.95 down
  // a tick; ours hung in the air over it). ONE sighting. GDLM_UFOSLIDE=0 = held to it
  const UFOSLIDE = ENV.GDLM_UFOSLIDE !== "0";
  function clampFly(s, held) {
    if (UFOSLIDE && s.mode === "ufo" && s.onSlope && s.grav === 1 && s.slopeRise < 0 && s.vy < 0) return;
    const up = s.vy * s.grav, hi = s.mini ? 9.412 : C.SHIP_UP, lo = s.mini ? -7.529 : C.SHIP_DOWN;
    // GD (PlayerObject::updateJump, 2.2081 decompile) clears m_isAccelerating only while the speed is INSIDE the caps (down < vy
    // < up, in the player's own sense): a flier still falling faster than the cap keeps it and is not clamped. MEASURED
    // 2026-12-03 (Amethyst's probe run, step 212): a spider that took a red pad entered a UFO upside down at 6.64 and kept
    // gaining (7.42 ten ticks on); the sim clamped it to 6.4. GDLM_ACCELWIN=old = the old rule (cleared at up <= hi).
    // A HELD ship is not caught at the down cap either: one that comes in falling faster climbs back at its held pull (a cube at -13.8 into a ship portal
    // in GD, 2026-12-25: -7.007, -6.899, -6.791; the same in 152430888 and 75191065). GDLM_FALLHELD=0 = caught at once
    if (s.boost && up <= hi && (ACCEL_OLD || up > lo)) s.boost = false;
    if (!s.boost) { if (up > hi) s.vy = hi * s.grav; if (up < lo && !(held && FALLHELD && !(s.capT !== undefined && s.tick - s.capT < 3))) s.vy = lo * s.grav; }
  }
  // a teleport's options, from gdsolver's reading of GD's disassembly (dp/src/dp/modifiers.hpp, constants.hpp --tppush;
  // GJBaseGameLayer::teleportPlayer): key 354 (m_gravityMode) sets the gravity after the move, 1 normal / 2 flipped /
  // 3 toggle; key 345 (static force) then SETS the velocity to key 346 along the exit's direction, (portal-like exit ? 180 :
  // 90) - the exit's rotation (key 443: adds instead of setting). (352 is ignore X, 353 ignore Y; 347 redirected force is not
  // modelled.) gdsolver: "only lv22's gravity-switching 747 gets its exit vy (the fixed +18)": Dash's 747 at block 434.5 turns
  // the upside-down cube to normal gravity and sends it up at 18, to the yellow orb and the 45 degree dash orb over the wall at
  // 453. UNCHECKED in our own probe runs. GDLM_TP_OPTS=off = the old way (no gravity, no force); GDLM_TP_GRAV_KEEP=1 = the
  // gravity change without the halving of a flip
  // teleport keys 352 ignore X / 353 ignore Y: the player keeps that coordinate (TeleportPortalObject's save string and
  // GJBaseGameLayer::teleportPlayer, 2.2081 decompile; GLUNGUS's 3022 at x 7365 has 352: GD probe 2026-12-16 kept x 7365.17,
  // the sim had jumped back to the target's 7335). 351 save offset: tpSaved. GDLM_TPIGNORE=0 = off
  function tpIgnore(s, o, px, py) {
    if (ENV.GDLM_TPIGNORE === "0" || !o || !o.props) return;
    if (o.props["352"] === "1") s.x = px; if (o.props["353"] === "1") s.y = py;
  }
  // The exit's flip counts too (GJBaseGameLayer::teleportPlayer): (exit flipped in x ? 180 : 0) + (a portal ? 180 : 90) - the
  // EXIT's rotation. A 747's exit half (749) has the 747's rotation and the opposite flip (PlayLayer::addObject), so a plain
  // one points right and one turned -90 up; a 2902 / 3022 / 3027 takes its target object's. Crystal drops (152750722): the
  // ball was thrown into the spikes under the platform it belongs on. GDLM_TPEXIT=0 = the flip left out, the entrance's rotation
  // 351 on a 747 = save offset: his place measured from the portal is added to the exit, in x (where he otherwise keeps his own) as in y (Society 127323087 in GD, 2027-01-01, 3193: portal 3357,630 with
  // key 54 = 651, he touches it at 3342.302,674.675 and comes out at 3327.605,1325.675). ONE sighting; on a 2902 / 3022 UNMEASURED, left out. GDLM_TPSAVE=0 = dropped
  const TPSAVE = ENV.GDLM_TPSAVE !== "0";
  function tpSaved(s, b, y0) { if (!TPSAVE || !b.o.props || b.o.props["351"] !== "1") return; s.x += s.x - b.o.x - (b.mx || 0); s.y += y0 - b.o.y - (b.my || 0); }
  const TPEXIT = ENV.GDLM_TPEXIT !== "0", TP_PORTALS = new Set([38, 747, 749, 2064, 2902]);
  // the gravity a teleport sets is that player's alone: in a dual the other one is not turned the opposite way as by a gravity portal (Haunted #2 110398067 in GD, 2027-01-01, 22654: two robots, player 2
  // upside down, its 2902 with 354 = 1 sets it upright, player 1 stands on upright; one play). GDLM_TPALONE=0 = turned too
  const TPALONE = ENV.GDLM_TPALONE !== "0";
  const TPREDIRECT = ENV.GDLM_TPREDIRECT !== "0";
  function teleportOptions(s, o, portalExit, exit) {
    if (ENV.GDLM_TP_OPTS === "off" || !o.props) return;
    const P = o.props, g = +P["354"] || 0;
    if (g) { const to = g === 1 ? 1 : g === 2 ? -1 : -s.grav;
      if (to !== s.grav) { if (ENV.GDLM_TP_GRAV_KEEP === "1") { s.grav = to; s.grounded = false; } else flip(s); if (!TPALONE) s.lflip = true; } }
    if (P["345"] === "1" && P["347"] !== "1") {
      const f = +P["346"] || 0, e = TPEXIT && exit || o, fl = TPEXIT && (exit ? exit.flipX : portalExit && !o.flipX);
      const ang = ((portalExit || TPEXIT && exit && TP_PORTALS.has(exit.id) ? 180 : 90) + (fl ? 180 : 0) - (e.rot || 0)) * Math.PI / 180;
      let v = f * Math.sin(ang);
      if (TPEXIT && exit && s.hd) v = f * (toF(s.hd, Math.cos(ang), Math.sin(ang))[1] - toF(s.hd, 0, 0)[1]);
      s.vy = P["443"] === "1" ? s.vy + v : v; s.grounded = false;
    }
    // "redirect force" (347): the speed he has turns to where the exit points; an unturned 747's exit points right, so nothing is left up or down (GRIEF 149992717 in GD, 2026-12-30, 28333: a cube going up
    // at 7.1 comes out at 0; a wave too). Other exits are not in: how much of the speed they give is unmeasured. GDLM_TPREDIRECT=0 = the speed kept
    if (TPREDIRECT && P["347"] === "1" && portalExit && !exit && !((o.rot || 0) % 180)) { s.vy = 0; s.grounded = false; }
  }
  // the dash line's slope (dy per unit of x) for a ring turned rot degrees (flipX already added): GD's startDashing
  function dashSlope(rot) {
    const norm = v => v > 180 ? v - 360 : v < -180 ? v + 360 : v;
    let a = norm(((-rot) % 360 + 360) % 360);
    if (Math.abs(a) > 90) a = norm((a > 0 ? 180 : -180) - a);
    a = Math.max(-70, Math.min(70, a));
    const r = a * Math.PI / 180; return Math.sin(r) / Math.abs(Math.cos(r));
  }
  // GDLM_HSLOPE=1 (EXPERIMENT, Evgeni's Dash clear 2026-11-30: the spider after the swing at block 379 dies on a hidden slope
  // (1746 turned -90) inside two H blocks 1859): an armed H block makes a slope's kill box safe too, as it does a block's
  const HSLOPE = ENV.GDLM_HSLOPE === "1";
  const CAP_SPREAD = ENV.GDLM_CAPSPREAD !== "0";   // a capped flying front keeps a state per height (solveSweep)
  const ORB_WINS = ENV.GDLM_ORBWINS !== "0";   // an orb taken this tick blocks the upside-down coyote jump (stepOne)
  const CAP_BOOST = ENV.GDLM_CAPBOOST !== "old";   // orbs and non-red pads leave the fliers capped (useOrb / usePad)
  // a portal, pad or orb with "multi activate" (key 99) works again each time the player comes back to it: Imagine a place (143563955)
  // starts with a fall caught by one 747 locked to the player's x, twice; with the second lift the fall ends to the unit on the level's
  // first platform, without it the player drops past the whole level. The orb is ready for each new press. UNMEASURED in GD.
  // GDLM_MULTIACT=0 = once only
  const MULTIACT = ENV.GDLM_MULTIACT !== "0", multiOf = b => MULTIACT && !!b.o.props && b.o.props["99"] === "1";
  const spent = (s, b) => { if (!s.used.includes(b.i)) return false; if (!multiOf(b) || (b.kind !== "orb" && touchingP(s, b))) return true; s.used = s.used.filter(i => i !== b.i); return false; };
  const TP_FIRST = ENV.GDLM_TPFIRST !== "0";   // teleport portals act before the solids (teleportsOf)
  const ACCEL_OLD = ENV.GDLM_ACCELWIN === "old";   // the fliers' cap exemption kept while falling past the cap (clampFly)
  // a black orb throws a spider down at 1.1 x 15 = 16.5 (cube, ball and robot get 15). One that was still rising at more than twice its
  // gravity (1.916, GD's own test for falling) is let through the fall cap for a tick: -16.5, -16.629, then -15 (37187779 in GD, 2026-12-25,
  // tick 8564, rising 2.97). Slower than that it counts as falling and is capped at once: 16.5, then 15 (152755949, 8521, rising 0.90 with the
  // button down; main level 21, 9481, rising 0.73; 152430888, 13560, falling). GDLM_SPIDERDROP=0 = 15 for the spider too
  const SPIDER_DROP = ENV.GDLM_SPIDERDROP !== "0" ? 16.5 : C.MAX_FALL;
  // ...and a UFO at 0.8 x the ship's 14 = 11.2 (150599400 in GD, 2026-12-26, tick 2893, upside down; a mini UFO is unmeasured, given the same). GDLM_UFODROP=0 = 15
  const UFO_DROP = ENV.GDLM_UFODROP === "0" ? 15 : 11.2;
  let dropUp = null;   // the spider a black orb caught rising fast on this tick
  const RING_ACC = ENV.GDLM_RINGACC !== "0";   // red and black orbs set the cap exemption (useOrb)
  const HOLD_DEAD = ENV.GDLM_HOLDDEAD !== "0";   // a press spent by a ball tap / spider teleport / ring is not a hold (stepOne)
  const SPPADHOLD = ENV.GDLM_SPPADHOLD !== "0";
  // the teleport portals (747, 2902) of one tick. GD's collisionCheckObjects acts on portals in its first pass and queues the
  // solids and hazards for a second one, which meets the TELEPORTED body (gdsolver collide.hpp case 0x1c). So they run before
  // the solids here (2026-12-03, Avernus probe run: a ship starts inside two blocks with a 747 behind it at x -28; GD
  // teleports it out on its first step and lives, the sim killed it on the blocks first). GDLM_TPFIRST=0 = the old order.
  // a flyer teleported off its band's floor (or roof) on the tick that floor stopped it keeps the speed of its move: the portals come before the edge (Avernus 89496627 in GD,
  // 2026-12-28, tick 1: -0.069 where the sim had 0, a tick behind from there on). GDLM_TPFLOOR=0 = stopped
  const TPFLOOR = ENV.GDLM_TPFLOOR !== "0";
  // a 2902 lifted by an area effect takes him later, 13.2 before its middle, not 15.5 (Haunted Gauntlet #2 110398067 in GD, 2027-01-01, 25949: player 2 at half speed, not taken at 13.48, taken at 12.95,
  // the same in six tries). A FIT to one sighting, the cause is not known: the area effect, or the 0.5 warp he is in. GDLM_TPAREA=0 = as any other
  const TPAREA = ENV.GDLM_TPAREA === undefined ? 13.2 : +ENV.GDLM_TPAREA;
  const tpLate = (w, s, b) => { const A = TPAREA && b.groups && (w.base || w).trig && (w.base || w).trig.area; return !!A && b.groups.some(g => A.has(g)) && b.o.x - s.x > TPAREA; };
  // of two teleport portals (747) on one spot GD takes the first of its walk, by section and then the level's order, one in a switched group too: the list had those last
  // (Digital Descent 37456092 in GD, 2027-01-02, 24424: key 54 = 309.5 first, 369.5 after it, out at 715, not 775). GDLM_TPWALK=0 = the list's own order
  const TPWALK = ENV.GDLM_TPWALK !== "0";
  function tpWalk(list) { if (!TPWALK) return list; let n = 0; for (const b of list) if (b.kind === "teleport") n++; return n < 2 ? list : list.filter(b => b.kind === "teleport").sort((a, b) => bySec(b, a)); }
  function teleportsOf(w, s, b, vyMoved) {
    if (b.kind === "teleport" && b.o.id === 2902) { if (touchingP(s, b) && !tpLate(w, s, b)) { s.used.push(b.i);
      // 2902 (2.2, UNCHECKED in GD: GDLM 85 lab): to the target group's object (key 51), x and y, speed kept. In a turned
      // frame the target's WORLD point goes into the frame (2026-12-01: Dash's maze teleport set frame x = 15555, a world
      // x of -15555, and the route then "progressed" 16000 units through empty space to block 1249). Its x may lie
      // behind: the x walk of triggers does not go back (a trigger already passed stays fired), as GD's index walk.
      const B = w.base || w, g = +(b.o.props && b.o.props["51"]) || 0;
      if (!B.tpTargets) { B.tpTargets = new Map(); for (const o of B.objects) for (const q of groupsOf(o)) if (!B.tpTargets.has(q) && o.id !== 2902) B.tpTargets.set(q, o); }
      // ...its own group too, where nothing else carries it: only its height and its push then (Acid #3 124602136 in GD, 2026-12-29, 9158: 2902 turned -270, keys 51 = 57 = 10,
      // 352, 443 and 346 = 3.15: a ball rolling in at vy -0.129 leaves at 3.021). GDLM_TPSELF=0 = no target, nothing happens
      const tg = g && (B.tpTargets.get(g) || (TPSELF && groupsOf(b.o).includes(g) ? b.o : undefined));
      if (tg) { const [tu, tv] = s.hd ? toF(s.hd, tg.x, tg.y) : [tg.x, tg.y]; const px0 = s.x, py0 = s.y; s.x = tu; s.y = tv; tpIgnore(s, b.o, px0, py0); s.grounded = false; s.onSlope = false; s.act = b.d.name; s.tpd = (s.tpd || 0) + 1; teleportOptions(s, b.o, false, tg); if (TP2WAIT && !s.hd) { s.tpOut = TPBAND && !tpInBand(s); tpMark(w, s, b, px0, py0); } } } }
    else if (b.kind === "teleport") { if (touchingP(s, b)) { s.used.push(b.i);
      // to the exit: same x, the portal's y + key 54, speed kept (UNCHECKED; rotated portals, "smooth"
      // teleport and the 2.2 options 345+ are not modelled)
      // a turned portal: the exit is key 54 along the portal's own turned axis; only its height is
      // used (Deadlocked's portals at -53/-90 degrees; UNCHECKED whether GD also moves x)
      // a portal turned a quarter (90, -90, 270) moves the full key 54 straight up/down, like an
      // unturned one -- cos would make it a no-op (Deadlocked's ball part, 13245-14771: the full offset
      // gets the sweep 80+ blocks on, neither "no move" nor "x moves by 54" passes; "angle mod 90" fits too)
      // MEASURED 2026-11-26 (the user's Deadlocked attempt, probe log, steps 1745-1749): a portal turned -53 degrees moves
      // the player to the portal's y + the FULL key 54 (169), not 169 cos 53; GDLM_TP_COS=1 = the old turned-axis guess
      const off = +(b.o.props && b.o.props["54"]) || 0, deg = b.o.rot || 0;
      const rr = ENV.GDLM_TP_COS !== "1" || (b.o.props && b.o.props["55"] === "1") || Math.abs(deg) % 180 === 90 ? 0 : deg * Math.PI / 180;
      if (TPSLOPE && s.slT > 0 && s.mode === "spider") s.vy = 0; else if (TPFLOOR && vyMoved && !s.vy && s.grounded && BAND[s.mode]) s.vy = vyMoved; const px = s.x, yWas = s.y; s.y = b.o.y + off * Math.cos(rr) + (b.my || 0); tpSaved(s, b, yWas); s.grounded = false; s.onSlope = false; s.act = b.d.name; s.tpOut = TPBAND && !tpInBand(s); tpMark(w, s, b, px, yWas); locksStay(w, s, s.y - yWas); teleportOptions(s, b.o, true); } }
  }
  // where a teleport took him from, for what waits a tick at its exit. The 2902 waits by the same order as the 747 (GRIEF 149992717 in GD, 2026-12-30, 33944: a wave comes out among ball, mini and speed
  // portals placed before the 2902 in the level string, and meets them a tick later: 1.35 further on, a spike hit 416 ticks after). ONE sighting; in turned play UNMEASURED. GDLM_TP2WAIT=0 = at once
  const TP2WAIT = ENV.GDLM_TP2WAIT !== "0";
  function tpMark(w, s, b, x0, y0) { s.tpAt = s.tick; s.tpI = b.i; s.tpX0 = x0; s.tpY0 = y0; s.tpSx = x0 > 0 ? Math.floor(x0 / 100) : 0; s.tpSy = w.ySec ? yCell(y0) : 0; }
  // is b met after the teleport portal s.tpI in GD's collision walk of this tick (see the pad / gravity skip in stepOne)
  const NAJFLY = ENV.GDLM_NAJFLY !== "0", CTLNOW = ENV.GDLM_CTLNOW !== "0", SWINGORB = ENV.GDLM_SWINGORB !== "0", CTLBACK = ENV.GDLM_CTLBACK !== "0";
  // a pad the walk meets before the teleport portal, touched from where he was before the jump, throws him as well: he comes out with the pad's speed (The Golden 60978746 in GD,
  // 2026-12-28, 10050: a ship, a pink pad, 5.600). Jump pads only. ONE sighting. GDLM_TPPADWAS=0 = not touched
  const TPPADWAS = ENV.GDLM_TPPADWAS !== "0";
  // ... and a mode, speed, size or gravity portal met before it and touched only from where he was is taken as well, though he comes out clear of it (GRIEF 149992717 in GD,
  // 2026-12-29, 15607: a mini wave comes out of the 747 a ship). GDLM_TPOLD=0 = only one he touches at the exit too
  const TPSELF = ENV.GDLM_TPSELF !== "0", TPOLD = ENV.GDLM_TPOLD !== "0"; let tpPre = null;   // set by tpWaits, read by the same portal's own branch right after
  const touchingT = (s, b) => { const was = tpPre === b; tpPre = null; return touchingP(s, b) || was; };
  function tpWaits(w, s, b) {
    if (!((b.kind === "pad" || b.kind === "gravity" || TPWAIT && (b.kind === "speed" || b.kind === "mode" || b.kind === "size")) && ENV.GDLM_TPPAD !== "old" && !tpAfter(w, s, b) && !(TPWAS && b.kind !== "pad" && (TPGRAV || b.kind !== "gravity") && touchingP(Object.assign(clone(s), { x: s.tpX0, y: s.tpY0 }), b) && (TPOLD && (tpPre = b), true)))) return false;
    if (TPPADWAS && b.kind === "pad") padBefore(w, s, b);
    return true; }
  function padBefore(w, s, b) { if (b.d.act !== "jump") return; const x = s.x, y = s.y; s.x = s.tpX0; s.y = s.tpY0; const hit = touching(s, b) && padHit(s, b); s.x = x; s.y = y; if (hit) { usePad(w, s, b); s.y = y; } }
  // ... and a gravity portal only the new mode's bigger box reaches, out of a spider, waits that tick too: of two opposite ones on one spot the later in the level string then has the last word
  // (Firework 75206202, 5799,375: the way on is upside down; ours became a cube between the two and took them a tick apart, in the wrong order). Read off the level, NOT seen in GD yet. GDLM_SPIDERBOX=0 = at once
  const SPIDERBOX = ENV.GDLM_SPIDERBOX !== "0", spiderBox = (s, b, m) => SPIDERBOX && b.kind === "gravity" && m === "spider" && s.mode !== m && !touchingP(Object.assign(clone(s), { mode: m }), b);
  const WAVEPAD = ENV.GDLM_WAVEPAD !== "0", TPWAIT = ENV.GDLM_TPWAIT !== "0", TPWAS = ENV.GDLM_TPWAS !== "0", TP_ORDER = ENV.GDLM_TPORDER !== "0";
  function tpAfter(w, s, b) {
    if (!TP_ORDER || s.tpI == null || !b.o) return false;
    const P = (w.base || w).objects[s.tpI], sec = o => (o.x > 0 ? Math.floor(o.x / 100) : 0);
    if (!P) return false;
    const bs = sec(b.o), ps = sec(P);
    if (bs < Math.max(0, s.tpSx - 1) || bs > s.tpSx + 1) return false;
    const pc = (w.ySec && yCell(P.y)) || 0;
    if (w.ySec && Math.abs(b.yc - s.tpSy) > 1) return false;
    return bs > ps || (bs === ps && (b.yc > pc || b.yc === pc && b.i > s.tpI));
  }
  // ...but where an H block (1859) lies on that block, what is over his head after the flip stops it: he is level with it and still (Acid #2 127028328 in GD, 2026-12-29, 8775, 8821 and
  // 8867: a cube standing under a ceiling, 465.000 and 0, then -0.216). Cube only. GDLM_HFLIP=0 = the step is kept there too
  const HFLIP = ENV.GDLM_HFLIP !== "0", hFlip = s => HFLIP && s.hArm > 0 && s.mode === "cube";
  // a ball turned upside down by a gravity portal on its way up a floor slope starts from rest, is pushed on up and thrown off the end by the whole ride, before and after the turn (Treasure #3
  // 116662608 in GD, 2026-12-30, 20816-20823: 0, 0.129 a tick, then 5.544). ONE sighting. GDLM_BALLTURN=0 = half the slope's speed, thrown by the ticks after the turn only
  const BALLTURN = ENV.GDLM_BALLTURN !== "0";
  const rodeDown = (s, m) => PORTALOFF && m === "cube" && s.grav === -1 && !s.mini && rodeCsl > 0 && s.cslXe > 0;
  const turnedBy = (s, b, m) => { gravityPortal(s, b); if (s.cslXe > 0) portalOff(s, s.cslRise); else if (s.udC === s.tick) portalOff(s, carryRise); if (OGPORTAL && m === "cube" && s.grav === 1) s.og = false; awayStand(s, b); };
  function gravityPortal(s, b) {
    const to = b.d.grav === 0 ? -s.grav : b.d.grav;
    if (to !== s.grav) {
      if (BALLTURN && s.mode === "ball" && s.grav === 1 && s.slT && s.slopeRise > 0) { s.vy = 0; s.buT = s.tick; s.buS = s.tick - s.slT; s.buR = s.slopeRise; }
      // a "toggle" gravity portal (2926) turns only the player that touches it (Force #3 110772842 in GD, 2026-12-29, 11659, the one spot recorded). GDLM_TOGGLEONE=0 = the other one too
      flip(s); s.lflip = !(TOGGLEONE && +b.o.id === 2926); s.act = b.d.name;
      if (HOVERFLIP && s.mode === "robot" && s.hover < C.ROBOT_HOVER) { s.hovL = s.hover + 1; s.hover = Math.max(s.hover, C.ROBOT_HOVER - 1); }
    }
  }

  // One physics step. inp = {press, held}: press = the button went down this step.
  // A level with dual portals goes through lib/dual.js, which steps each player with stepOne.
  // two cubes made while a still camera (1914) holds the view have no band, nor get one when that camera lets go (Swaggy 152702190 in GD, 2027-01-02, portal at 7683, the camera let go at 7847: at 8171-8179 both
  // fall past where the floor and the roof of a 270 band would be, 7 and 2 deep and on). ONE sighting, cubes. GDLM_DUALSTILL=0 = a band
  const DUALSTILL = ENV.GDLM_DUALSTILL !== "0", stillDual = (w, s) => { if (!DUALSTILL || s.mode !== "cube") return false; const L = (w.base || w).staticCams, c = L && camNow(L, s); return !!c && !c.end; };
  const DUAL_API = { modeWas, flip: s => flip(s), clone, BAND, DUALVY: ENV.GDLM_DUALVY !== "0", DUAL270: ENV.GDLM_DUAL270 !== "0", BALLBOUNCE: ENV.GDLM_BALLBOUNCE !== "0", DUALMODEFREE: ENV.GDLM_DUALMODEFREE !== "0", CTL2: ENV.GDLM_CTL2 !== "0", get ROOMS() { return ROOMS; } };
  // STATIC CAMERA BAND (2026-12-01, Dash's 3x ship at block 780): a Static Camera (1914) that moves Y opens "branch A" of
  // GD's getMin / MaxPortalY: the flying band is no longer the portal's (centre +- H/2) but the ground sprites, which ride
  // with the camera (gdsolver dp/src/dp/bands.hpp "STATIC CAMERA", read from GD's exe and its lv22 dump: "the band travels
  // more than 260px over lv22's ship stairs .. robot section"). Dash's 1914 at x 17775 moves the camera to y 765 over 1.3 s
  // while the corridor climbs; with the portal's band (390-690) no input passed, a coarse search with the ceiling lifted
  // flies through. Model: in a clamped band (a BAND mode, not Free Mode, unturned), past the last such trigger the band is
  // centred on the camera's y, eased from the previous trigger's y over its duration (in-out on key 30, by x at the current
  // speed); height H as the portal's. UNMEASURED: the zoom (GD reads the sprites back through it: H / zoom) and the band's
  // own 119-tick animation are left out, and an exit (110) or a channel trigger is not read. GDLM_STATICCAM=off = the old band.
  // THE CAMERA A STATIC CAMERA STARTS FROM (Treasure 113352688 in GD, 2026-12-26, ticks 3181-3258, the camera of every tick in the log): a cube fell
  // out of the view into a ball portal, 4 ticks later a static camera eased the view from where the cube's camera stood (1177.8) to its target 870
  // over 120 ticks, and the ball rode the ground sprites down with it (y 968 -> 1031, then 77 units in 70 ticks), to 0.01 unit. So the centre of the
  // view is kept in s.camC in a level with static cameras: a cube's / robot's holds while he is within 70 over and 40 under it (upside down 40 and
  // 70), else closes 1/40 of the rest a tick (Treasure 91446593's log: both sides, to 0.001); a band's goes to
  // the band's middle in 120 ticks from the portal, in-out on 2, as the ground slides in. GD's own easing (key 30, 85), by ticks, one tick behind the
  // trigger. GDLM_CAMSTART=0 = from the last static camera's target, or at once
  const CAMSTART = ENV.GDLM_CAMSTART !== "0", VIEW_MID = 160, VIEW_LOW = 70;   // the ground's rest view: 90 under the ground
  function camCentre(w, s, c) {
    if (c && !c.end) {
      let S = s.scam;
      if (!S || S.x !== c.x || (c.follow && c.aim)) {
        const to = c.aim ? poseOf(w, s, c.aim.o, c.aim.gs, c.aim.rots, new PoseCache(new Map()))[1] : c.cy;
        if (!S || S.x !== c.x) S = s.scam = { x: c.x, from: s.camC == null ? (c.prev === c.cy ? to : c.prev) : s.camC, to, t: s.tick };
        else if (S.to !== to) S = s.scam = { x: S.x, from: S.from, to, t: S.t };
      }
      const t = c.dur > 0 ? (s.tick - S.t + 1) / (240 * c.dur) : 1;
      return s.camC = t >= 1 ? S.to : S.from + (S.to - S.from) * ease(c.ease, c.rate, t);
    }
    const up = s.grav === -1 ? 40 : 70, dn = 110 - up;
    if (BAND[s.mode] && s.ceilY < Infinity) {
      const to = (s.floorY + s.ceilY) / 2, S = s.scam;
      if (s.bandT == null) { s.scam = undefined; return s.camC = s.camC == null ? to : s.camC + (to - s.camC) / 60; }
      const B = s.scam = S && S.x === null && S.t === s.bandT ? S : { x: null, from: s.camC == null ? to : s.camC, to, t: s.bandT };
      return s.camC = B.from + (to - B.from) * ease(1, 2, (s.tick - B.t) / 120);
    }
    else {
      s.scam = undefined;
      const cur = s.camC == null ? Math.max(VIEW_LOW, s.y - 45) : s.camC, dy = s.y - cur;
      s.camC = Math.max(VIEW_LOW, cur + (dy > up ? dy - up : dy < -dn ? dy + dn : 0) / 40);
    }
    return s.camC;
  }
  function staticBand(w, s) {
    const L = (w.base || w).staticCams;
    if (!L || s.hd) return;
    const c = camNow(L, s);
    if (CAMSTART) {
      const cy = camCentre(w, s, c);
      if (!c || c.end || !BAND[s.mode] || s.freeMode) { s.camLo = undefined; return; }
      s.camLo = cy - BAND[s.mode] / 2;
      s.floorY = Math.max(0, s.camLo); s.ceilY = s.floorY + BAND[s.mode];
      return;
    }
    if (L.moving) staticAim(w, s, c);
    if (!c || c.end || !BAND[s.mode] || s.freeMode) return;
    let t = c.dur > 0 ? (s.x - c.x) / (SPEEDS[s.sp].x * 60 * c.dur) : 1; t = Math.max(0, Math.min(1, t));
    if (c.ease) { const r = c.rate || 2; t = t < 0.5 ? Math.pow(2 * t, r) / 2 : 1 - Math.pow(2 - 2 * t, r) / 2; }
    const from = s.scam ? s.scam.from : c.prev, to = s.scam ? s.scam.to : c.cy;
    const cy = from + (to - from) * t, H = BAND[s.mode];
    s.floorY = Math.max(0, cy - H / 2); s.ceilY = s.floorY + H;
  }
  // ...and the ground sprites slide in from the edge of the view: for the first 120 ticks after the portal the floor is still under its place (and the
  // roof over it), in-out on 2. Nothing stops the fall there: he is only pushed up with it, vy as it was, until it stands (137706235 in GD, 2026-12-26,
  // ticks 5735-5756: a mini ship 0.611 under the floor 20 ticks before the end, 0.153 at 10, 0 at 0, then vy 0). MEASURED from halfway on, one ship band
  // of 300 in a view 320 high; the start (one unit out of view) and the other modes follow from that. GDLM_BANDSLIDE=0 = it stands at once
  const BANDSLIDE = ENV.GDLM_BANDSLIDE !== "0";
  // a zoomed view is smaller, and so is the way in: all of it divided by the zoom, 161 / z - band / (2z); and the floor goes to the still camera's middle less half the ZOOMED band, held
  // over the ground only then (Clubslide 104679338 in GD, 7659-7686, zoom 1.2: from 9.15 out, to 24.76 = 149.76 - 125; one sighting). GDLM_BANDSLIDEZ=0 = as with no zoom
  const BANDSLIDEZ = ENV.GDLM_BANDSLIDEZ !== "0";
  function bandGap(w, s) {
    if (!BANDSLIDE || s.bandT == null || s.freeMode || s.hd || !BAND[s.mode]) return 0;
    const t = (s.tick - s.bandT) / 120; if (!(t < 1)) return 0;
    const L = (w.base || w).staticCams, c = L && camNow(L, s); if (!c || c.end) return 0;
    return (161 - BAND[s.mode] / 2) / (BANDSLIDEZ && s.obZ || 1) * (t < 0.5 ? 1 - 2 * t * t : 2 * (1 - t) * (1 - t));
  }
  // A static camera whose target a trigger moves (2026-12-25, Spectral Mansion: a move carries the target 1710 down, the sim kept
  // the band up where the target was built and the route flew over the level). The camera takes the target's place as the
  // player crosses the trigger and stays there (GDLM 84 in GD: a target moved later does not move the view), unless
  // key 212 is set: then it goes with the target. s.scam = { x: the camera's, from, to }, a new object at each change;
  // only in levels with such a target. GDLM_STATICTGT=0 = the target as built.
  function staticAim(w, s, c) {
    const S = s.scam;
    if (!c || c.end) { if (S) s.scam = undefined; return; }
    if (S && S.x === c.x && !(c.follow && c.aim)) return;
    const to = c.aim ? poseOf(w, s, c.aim.o, c.aim.gs, c.aim.rots, new PoseCache(new Map()))[1] : c.cy;
    if (S && S.x === c.x) { if (S.to !== to) s.scam = { x: c.x, from: S.from, to }; return; }
    s.scam = { x: c.x, from: S ? S.to : c.prev === c.cy ? to : c.prev, to };
  }
  // CAMERA OFFSET BAND (the band lab, GDLM band lab run 1, 2026-12-04, knowledge/camera_gd.md "The band and the camera
  // offset"): a camera offset (1916) moves a flying / ball band by its y value, also when set after the portal and while it
  // eases (station 3: the floor carried a falling ship up 200 at the offset's pace; station 5: +200 set 0.8 s in moved the
  // band); a negative one does not take the floor under the ground (stations 4, 7: floor 0). HouseAdventure's TV ship died
  // in GD on this (+200 easing in at its portal). UNMEASURED: a negative offset on a band above the ground (shifted, or
  // ignored?), and the zoom (station 6: zoom 0.55 made the band taller than 489, not how much). GDLM_OFFSETBAND=off = old.
  // the last trigger of an x-ordered list at or before x (null: none yet), by halving: a level with a camera move a bar has hundreds
  // the static camera in force: the last one passed by x, or one fired since (s.camT = { c, base: the one passed by x when it fired })
  const CAMTOUCH = ENV.GDLM_CAMTOUCH !== "0";
  function camNow(L, s) { const c = lastBy(L, s.x); return s.camT && s.camT.base === c ? s.camT.c : c; }
  function lastBy(L, x) { let a = 0, b = L.length; while (a < b) { const m = (a + b) >> 1; if (L[m].x <= x) a = m + 1; else b = m; } return a ? L[a - 1] : null; }
  function offAt(L, x, speed) {
    const c = lastBy(L, x);
    if (!c) return 0;
    let t = c.dur > 0 ? (x - c.x) / (speed * 60 * c.dur) : 1; t = Math.max(0, Math.min(1, t));
    if (c.ease && t > 0 && t < 1) { const r = c.rate || 2; t = t < 0.5 ? Math.pow(2 * t, r) / 2 : 1 - Math.pow(2 - 2 * t, r) / 2; }
    return c.prev + (c.dy - c.prev) * t;
  }
  // CAMERA MODE (trigger 2925, "free mode" = key 111), crossed inside a band: LiniX Land (151872047) sets it in a spider part, 20 blocks
  // on pillars hang from above the band's roof with orbs over it, and a spider kept under the roof runs into the first pillar whatever it
  // presses. Free = no floor or roof, as a free mode portal; not free = the band of the last portal again. UNMEASURED; GDLM_CAMMODE=0 = off
  // MEASURED: one that turns it off gives a flyer in free flight no band back (Strange #3 99230232 in GD, 2026-12-29, 16852: a mini swing at 741 flies on there, the last portal's band is
  // 530 to 730). GDLM_FREESTAY=0 = the last portal's band
  const FREESTAY = ENV.GDLM_FREESTAY !== "0";
  function cameraMode(w, s) {
    const L = (w.base || w).camModes, c = L && !s.hd ? lastBy(L, s.x) : null;
    if (!c || !BAND[s.mode] || c.x <= s.x - SPEEDS[s.sp].x / 4 - 0.01 || !!s.freeMode === c.free || FREESTAY && !c.free) return;
    s.freeMode = c.free; s.floorY = 0; s.ceilY = Infinity;
    if (!c.free && s.portalY != null) { s.floorY = Math.max(0, Math.floor((s.portalY - BAND[s.mode] / 2) / 30) * 30); s.ceilY = s.floorY + BAND[s.mode]; }
  }
  const ZOOMSOON = +(ENV.GDLM_ZOOMSOON === undefined ? 4 : ENV.GDLM_ZOOMSOON);
  // the zoom's ease counts whole ticks from the first one past the trigger (x here is the place before this tick's move, so one more) (Haunted #2, 11593-11596: 389.001, 390.002, 391.003, 392.002 of them read back from GD's gliding floor). GDLM_ZOOMTICKS=0 = by x
  const ZOOMTICKS = ENV.GDLM_ZOOMTICKS !== "0";
  // THE BAND GOES WITH EVERY ZOOM, however long after its portal, about its middle (the same level as the wave, run18zd: a portal at zoom 0.8 lays the middle at 1950, 460 ticks on a zoom back to 1 starts, and GD's
  // floor is 1800 = 1950 - 150, the view's middle in its log 1950 too).
  // Not a band that stands on the level's ground: there a zoom long after the portal left the roof where it was (RainbowRoad v10, knowledge/camera_gd.md). GDLM_ZOOMFOLLOW=0 = the zoom at the portal, or within ZOOMSOON ticks of it
  const ZOOMFOLLOW = ENV.GDLM_ZOOMFOLLOW !== "0";
  // a zoom that starts while the one before it still runs goes on from where that one had got to, not from its target (110679874 in GD, 2015-2019: 0.8 to 1.5 in 2 s, 300 units on back to 0.8; the
  // ball comes to rest under a roof at 383.934 that rises 0.021 a tick = zoom 0.8337; from 1.5 it would be 0.947). GDLM_ZOOMFROM=0 = from the target
  const ZOOMFROM = ENV.GDLM_ZOOMFROM !== "0";
  // a camera offset moves the band by its own ease (key 30 / 85) in whole ticks too, and beside a zoom the band has the zoom's size of that tick, not its target's: our GDLM 44 hellgate gameplay full in GD
  // (2027-01-01, 3280 on: offset 40.5 on ease 3 and zoom 0.856, both 0.35 s from one x; a UFO on the ground is lifted 4.161 the first tick = 40.5 sqrt(1/84) - 150 (1/0.99829 - 1), then 1.572, 1.145 ...).
  // GDLM_OFFTICKS=0 = one ease for all, by x, and no lift
  const OFFTICKS = ENV.GDLM_OFFTICKS !== "0";
  const ZOOMGLIDE = ENV.GDLM_ZOOMGLIDE !== "0", zoomGlide = (c, x, speed) => { let n = (x - c.x) / (speed / 4); if (ZOOMTICKS) n = Math.floor(n + 1e-4) + 1; const t = c.dur > 0 ? Math.max(0, Math.min(1, n / (240 * c.dur))) : 1; const from = ZOOMFROM && c.pre && c.pre.dur > 0 && c.x - c.pre.x < speed * 60 * c.pre.dur ? zoomGlide(c.pre, c.x - speed / 4, speed) : c.prev; return from + (c.dy - from) * (c.ease ? ease(c.ease, c.rate, t) : t); };
  // a flying band's floor on the level's own ground counts as moving too while a zoom or camera offset eases, although it stays where it is: the player is held there and his speed goes on building, and a SHIP with
  // the button down (used up by something else or not) is set 1 over it, stopped, and flies off from there (our rated 140 in GD, 2027-01-01, 5631-5675: a spider to -2.677, then a ship at 16.000 with the button down and at 15.000, falling on, without;
  // the ship's 16.000 in 13 more of our own plays: HouseAdventure, ThumperJumper, hellgate full). GDLM_GROUNDEDGE=0 = a floor like any
  const ROOFZOOM = ENV.GDLM_ROOFZOOM !== "0";
  const GROUNDEDGE = ENV.GDLM_GROUNDEDGE !== "0", easesAt = (c, x, sp) => !!c && c.dur > 0 && Math.abs(zoomGlide(c, x, sp) - zoomGlide(c, x - sp / 4, sp)) > 1e-7, edgeEases = (s, oc, zc) => { const sp = SPEEDS[s.sp].x; return easesAt(oc, s.x, sp) || easesAt(zc, s.x, sp); };
  function offsetBand(w, s) {
    if ((w.base || w).camModes) cameraMode(w, s);
    const L = (w.base || w).camOffs;
    if (!L || s.hd || !BAND[s.mode] || s.freeMode) { if (L) s.obA = null; return; }
    const Z = (w.base || w).camZooms, old = ENV.GDLM_ZOOMBAND === "bottom" || ENV.GDLM_ZOOMBAND === "top", live = ENV.GDLM_ZOOMBAND === "live";
    const zNow = Z && (old || live) ? offAt(Z, s.x, SPEEDS[s.sp].x) || 1 : 1;   // only the old rules read it
    // the zoom's height is taken when the band is set (the portal), not as the zoom changes later: the band lab measured only
    // a zoom set BEFORE the portal, and RainbowRoad v10 at 18% (2026-12-12) died in GD where a zoom eased in long after the
    // ship portal had opened the sim's roof 68 higher (the route flew over GD's roof into a cube portal there).
    // GDLM_ZOOMBAND=live = the old rule (the zoom at each moment)
    // ZOOM ABOUT THE BAND'S CENTRE (Hellgate 1:34 v22 probe run, 2026-12-21): a smooth-ship piece zooms to 0.9 over 0.4 s a
    // column and a half before its portal (band 90-390 at zoom 1, the zoom 0.975 of the way in when the portal was hit). GD's
    // ship glided on through y 90 with no press and died on the hidden saws under it; the sim's floor held it at 90. With the
    // band taken at the zoom trigger's TARGET (0.9) and grown about its centre (floor 90 - (333 - 300) / 2 = 73) the sim's ship
    // falls tick for tick with GD's and dies on its tick; the eased zoom (floor 86) dies 15 ticks late. One run: the floor is
    // known only to be under ~82. Matches TowerOfSkill v15's view ("a zoom about the band's centre", knowledge/camera_gd.md).
    // GDLM_ZOOMBAND=bottom = the old rule (the eased zoom, the floor kept).
    let zT = zNow;
    if (!old && Z) { const c = lastBy(Z, s.x); zT = c ? c.dy || 1 : 1; }
    const under = BANDSLIDEZ && s.camLo < 0 && s.floorY === 0;   // a still camera's band that reaches under the ground
    if (s.obA == null || s.floorY !== s.obA || under && s.obB !== s.camLo) { s.obB = under ? s.camLo : s.floorY; s.obZ = old ? zNow : zT; }   // a band from a portal (or a static camera)
    // A CAMERA OFFSET MET LATER TAKES THE BAND AGAIN at the zoom target of that moment (full Hellgate, GD play of 2026-12-23: ship portal
    // at zoom 1, then 40 and 300 units on a zoom of 0.82 / 0.88 with an offset trigger (dy 0) at the same x: GD's ship flew through y 285, the
    // roof at zoom 1, up to 299.3; Hellgate 1:34 v18's wave went past y 300 after a zoom 0.816 + offset). RainbowRoad v10 fits: its
    // last offsets came with the zoom back at 1, so its roof was the plain one again. GDLM_BANDRETAKE=0 = old (only the portal takes it).
    if (!old && Z && ENV.GDLM_BANDRETAKE !== "0") { const q = lastBy(L, s.x); if (q && q.x > s.x - SPEEDS[s.sp].x * 0.4) s.obZ = zT; }
    // ... and a zoom met within ZOOMSOON ticks of the portal is the band's zoom too (Gauntlet of Haunted #2 110398067 in GD, 2026-12-31, a UFO portal at 11203, the zoom 1.1 -> 0.8 two ticks later: it fell to 1757.1,
    // under the 1783.6 of a band at 1.1; at 0.8 the floor is 1732.5). ONE sighting; how late a zoom may come is open (4 = a frame). GDLM_ZOOMSOON=0 = the zoom at the portal
    // ... and goes with it as it eases, about the band's middle (the same level as the wave, run18zb, 11593: gliding on the floor, down 0.1125 a tick = 1920 - 150 / zoom, 0.93 by then). GDLM_ZOOMGLIDE=0 = its target at once
    const zc = Z && lastBy(Z, s.x);
    if (!old && zc && ZOOMSOON && s.tick - s.bandT <= ZOOMSOON) { if (ZOOMGLIDE && zc.x > s.x - SPEEDS[s.sp].x * (s.tick - s.bandT + 1) / 4) s.obL = zc.x; s.obZ = zT; } else if (s.obL !== undefined && s.bandT === s.tick) s.obL = undefined;
    let z = live ? zNow : s.obL !== undefined && zc && zc.x === s.obL ? zoomGlide(zc, s.x, SPEEDS[s.sp].x) : (s.obZ || 1);
    // (GDLM 120 v6/v7 probe runs found the same rule the same day: zoom 0.7, spider band 630 / 900 -> GD's roof 957.9 = 900 +
    // (270 / 0.7 - 270) / 2; band lab station 6: zoom 0.55 on the ground -> floor 0, roof over 489 = 300 / 0.55 from the ground.
    // GDLM_ZOOMBAND=top = all the growth on the roof, as "bottom")
    const H = s.dualBand ? D.dualBandOf(DUAL_API, s.mode) : BAND[s.mode];   // a dual ball's band is its own height
    const oc = OFFTICKS && lastBy(L, s.x), off = !OFFTICKS ? offAt(L, s.x, SPEEDS[s.sp].x) : oc ? zoomGlide(oc, s.x, SPEEDS[s.sp].x) : 0;
    if (ZOOMFOLLOW && zc && !old && !live) { const g = OFFTICKS ? zoomGlide(zc, s.x, SPEEDS[s.sp].x) || 1 : z; if (s.obB - (H / g - H) / 2 + off > 0) z = OFFTICKS ? g : zoomGlide(zc, s.x, SPEEDS[s.sp].x) || 1; }
    const cz = old || live ? 0 : (H / z - H) / 2, f = Math.max(0, s.obB - cz + off);
    // while its floor would go under the ground, the roof of such a band still comes down with a later zoom in, the band's height / zoom over the ground; it never goes up for one (our rated 141 in GD, 2027-01-01, 11065 on: an
    // upside-down swing pushed down by 300 / zoom, 364.240, 363.598 ..., to the thousandth, in a band laid at 0-375; RainbowRoad v10: a later zoom out left the roof at 300). GDLM_ROOFZOOM=0 = the roof as laid till the floor leaves the ground
    let r = f + H / z; if (ROOFZOOM && f === 0 && zc && !old && !live && zc.x > s.x - SPEEDS[s.sp].x * (s.tick - s.bandT) / 4) { const g = zoomGlide(zc, s.x, SPEEDS[s.sp].x) || 1; r = Math.min(r, H / g); }
    s.obM = s.obA === s.floorY && s.obA != null ? (Math.abs(f - s.floorY) > 1e-6 ? 1 : 0) + (Math.abs(r - s.ceilY) > 1e-6 ? 2 : 0) : 0;
    s.floorY = f; s.ceilY = r; s.obA = f;
    if (GROUNDEDGE && f === 0 && !old && !live && edgeEases(s, oc, zc)) s.obM |= 1;
  }
  // the press of a recorded play acts at the end of the tick: a spider that walks off its block on that very tick is in the air by then, and does not teleport (Crimson Planet 45866767 in GD,
  // 2026-12-29, 10264: vy -0.129 and falling on). Asked by a step without the press; not in a dual. GDLM_SPEDGE=0 = it teleports
  const SPEDGE = ENV.GDLM_SPEDGE !== "0", walksOff = (w, s, inp) => { const z = clone(s); step(w, z, { press: false, held: inp.held }); return !z.dead && z.mode === "spider" && !z.grounded && !z.onSlope && !(SPIDERCOYOTE && z.og); };
  // ... in a dual each of the two by himself (Force #3 110772842 in GD, 2026-12-29, 11837: player 2, mini, vy -0.129). GDLM_SPEDGE2=0 = both teleport
  // ... but one that a mini portal made smaller the tick before has not walked off: it teleports (Power #1 91791295 in GD, 2026-12-29, 8249, player 2). GDLM_SPSHRINK=0 = in the air too
  const SPSHRINK = ENV.GDLM_SPSHRINK !== "0";
  const SPEDGE2 = ENV.GDLM_SPEDGE2 !== "0", pairOff = (w, s, inp) => {
    const a = s.mode === "spider" && s.grounded, b = s.p2.mode === "spider" && s.p2.grounded; if (!a && !b) return inp;
    const z = clone(s); step(w, z, { press: false, held: inp.held }); const off = (on, q, q0) => !!(on && q && !z.dead && q.mode === "spider" && !q.grounded && !q.onSlope && !(SPIDERCOYOTE && q.og) && !(SPSHRINK && q0.act === "mini portal"));
    return { press: inp.press, held: inp.held, spNow: !off(a, z, s), spNow2: !off(b, z.p2, s.p2) }; };
  // an upside-down ball sliding down a STEEP (2:1) ceiling slope onto a thin line (a slab 3 units high or less) at its end, so deep that the line is inside its box, is set on the line's far side,
  // between it and the slope, and squeezed to death there, by no object (SAMMAN 152688999 in GD, 5713: two plays the same); just flipped the right way up, still pushed down by the slope, it is set there too, stands on the line and dies 16 ticks on at the block behind it (run17aw, 5713-5729): dead at once here as well. Down a 45-degree one it slides on under the line (86407629, 2844-2848). GDLM_LINESQUASH=0 = it slides through
  const LINESQUASH = ENV.GDLM_LINESQUASH !== "0", lineSquash = (w, s) => { const h = halfOf(s);
    for (const b of near(w, s.x, s.y)) if (b.kind === "solid" && b.y1 - b.y0 <= 3 && b.y1 < s.y + h && b.y0 > s.y - h && b.x0 < s.x + h && b.x1 > s.x - h && !(s.off && b.groups && b.groups.some(g => s.off[g]))) { s.y = b.y1 + h; s.vy = 0; s.grounded = true; s.dead = true; s.why = "squeezed at a line"; s.killer = b.o; return; } };
  // an upside-down ball that comes up from the air under a block with a solid right below it, the gap just its own height, is squeezed to death by no object, as the
  // upside-down UFO is (LIFTSQUEEZE): "lost in a dream" 146197533 in GD, 1387, a gap of 30 between two blocks
  // an area trigger had lifted to 960.022 and 990.022. Between blocks on the grid, 30 apart, it lives (142942, 21547; 142831332, 3922), so it is taken as a matter of GD
  // adding in 32 bits: only for blocks off the grid. A GUESS from ONE sample. GDLM_BALLSQUEEZE=0 = it rolls on in the gap
  const BALLSQUEEZE = ENV.GDLM_BALLSQUEEZE !== "0", ballSqueeze = (w, s) => { const h = halfOf(s);
    for (const b of stepObjs(w, s, { x: 0 })) if (b.kind === "solid" && !b.oneway && Math.abs(b.y1 * 4 - Math.round(b.y1 * 4)) > 0.02 && b.y1 >= s.y - h - 0.01 && b.y1 < s.y && b.x0 < s.x + h && b.x1 > s.x - h) { s.dead = true; s.why = "squeezed"; s.killer = b.o; return; } };
  // the height of the view's centre, for area triggers about the camera (538 = -3 and below): on foot it moves only while the player is more than 70 over it or 40 under it (swapped
  // upside down), by 1/40 of the way to that a tick, never under 115; a flying band's middle is reached in half a second, eased in and out. Read off Buzz Wave 152894176 in GD, 2026-12-29
  const CAMX0 = +(ENV.GDLM_CAMX0 || 299.5);   // the view starts with its left edge at 15 and waits for the player
  // the view's centre is 75 ahead of the player at zoom 1, 75 / zoom at another: he keeps his place on the screen (BIRTHDAY 152554545 in GD at 0.9: 11593, a saw an area move draws to the centre
  // misses him by a hair). w.second = played as attempt 2, whose view does not wait at the start: "lost in a dream" 146197533 is killed by its blocks on tick 1 of attempt 1 and of no later one
  const viewX = (w, s) => { const Z = (w.base || w).camZooms, x = s.x + 75 / (AREAVAR && Z && offAt(Z, s.x, SPEEDS[s.sp].x) || 1); return w.second || !AREAVAR ? x : Math.max(CAMX0, x); };
  // how far the view's centre is over the height kept in s.cyv: the camera offset (1916), and what a zoom adds with the view's bottom staying where it is (knowledge/camera_gd.md); a zoomed band's
  // own middle is the view's (its floor and roof already have the offset in them), so there s.cyv is that less this
  const viewLift = (w, s) => { const Z = (w.base || w).camZooms, z = Z && offAt(Z, s.x, SPEEDS[s.sp].x) || 1; return 160 * (1 / z - 1); };
  const viewUp = (w, s) => { const L = (w.base || w).camOffs; return (L ? offAt(L, s.x, SPEEDS[s.sp].x) || 0 : 0) + viewLift(w, s); };
  // a ship or wave far outside its flying band for a second tick dies, by no object: GRIEF 149992717 (wave, 685 over it after a teleport, 28345) and Artificial Ascent 27122654 (ship, 789 over, two plays,
  // 12198) in GD, 2026-12-30. The 300 is a guess between those and what lived: a spider 112 over its band 13 ticks long; balls 150 and 202 out were back a tick later. GDLM_FAROUT=0 = it lives
  const FAROUT = ENV.GDLM_FAROUT !== "0" ? 300 : Infinity;
  const farOut = (s, y0) => !(TRIGBAND && s.tpAt === s.tick) && (s.mode === "ship" || s.mode === "wave") && isFinite(s.ceilY) && Math.min(s.y, y0) > s.ceilY + FAROUT;
  // in free flight (portal key 111) the view's centre goes 1 / (4 x easing) of the way to 2 / zoom short of the player every tick: easing 10, or the portal's key 113 where 112 is set (Force #3
  // 110772842 in GD, camera logged, 2026-12-30: 1/40 for a wave, 20000-20700, 1/60 at easing 15 for a swing and a UFO, 21000-22211; both to 0.04). GDLM_FREECAM=0 = as on foot
  const DUALCUBEFREE = ENV.GDLM_DUALCUBEFREE !== "0";
  function freeBand(s, b) { s.floorY = 0; s.ceilY = Infinity; s.freeMode = true; const P = b.o.props; s.cyE = P && P["112"] === "1" ? +P["113"] || 10 : 10; }
  const FREECAM = ENV.GDLM_FREECAM !== "0";
  const needsCam = w => { const T = w.trig; if (T.needCam === undefined) T.needCam = !!T.area && T.list.some(t => t.kind === "area" && t.spec <= -3) || T.list.some(t => t.lockC || t.lockCX); return T.needCam; };
  // ... a static camera (1914) holds the view at its target's height, reached over its own time (150599400 in GD, 9225-9353: still at its target while the cube falls; 152685340, 8500-8680). GDLM_STATICMID=0 = by the player
  // ... and through a teleport the view of a player on foot goes with him at once (150599400 in GD, 9241-9257: from 1055 to 2225, 70 under him as he comes out). In flight UNMEASURED. GDLM_CAMTP=0 = it glides there
  const CAMTP = ENV.GDLM_CAMTP !== "0";
  const BANDMID = ENV.GDLM_BANDMID !== "0";
  const STATICMID = ENV.GDLM_STATICMID !== "0";
  function staticMid(w, s) { const B = (w.base || w).staticCams, k = STATICMID && B && B.length ? camNow(B, s) : null; if (!k || k.end) return false;
    const A = camTarget(w, s, poseCache(w, s)), up = viewUp(w, s), to = A ? A[1] : k.cy; if (!(s.cyTo === to)) { s.cyFrom = s.cyv === undefined ? to : s.cyv + up; s.cyTo = to; s.cyT = s.tick; }
    const q = k.dur ? Math.min(1, (s.tick - s.cyT) / (k.dur * C.TPS)) : 1; s.cyv = s.cyFrom + (to - s.cyFrom) * ease(k.ease, k.rate, q) - up; s.cyL = undefined; return true; }
  function camFollowX(w, s) {
    const B = w.base || w, k = STATICMID && B.staticCams && B.staticCams.length ? camNow(B.staticCams, s) : null, ox = B.camOffX ? offAt(B.camOffX, s.x, SPEEDS[s.sp].x) || 0 : 0, free = viewX(w, s) + ox;
    if (!k || k.end || k.yOnly) { s.cxv = free; s.cxK = undefined; return; }
    const A = camTarget(w, s, poseCache(w, s)), to = A ? A[0] : k.cx; if (s.cxK !== k.x) { s.cxK = k.x; s.cxF = s.cxv === undefined ? free : s.cxv; s.cxT = s.tick; }
    const q = k.dur ? Math.min(1, (s.tick - s.cxT) / (k.dur * C.TPS)) : 1; s.cxv = s.cxF + (to - s.cxF) * ease(k.ease, k.rate, q); }
  function camFollow(w, s) {
    if (CAMLOCKX) camFollowX(w, s);
    if (staticMid(w, s)) return;
    const band = isFinite(s.ceilY) && s.mode !== "cube" && s.mode !== "robot", up0 = band ? viewUp(w, s) : 0, c = s.cyv === undefined ? band ? (s.floorY + s.ceilY) / 2 - up0 : Math.max(115, s.y - 70) : s.cyv;
    // the glide to a band's middle is one glide, though a zoom or an offset moves the target meanwhile (146197533, 12600-12650, and Force #3, 20700-20990: begun again on every tick the view never came there, 50
    // short; ONE of each). GDLM_BANDMID=0 = begun again
    if (band && BANDMID) {
      const mid = (s.floorY + s.ceilY) / 2; if (!(Math.abs(s.cyTo - mid) < 8)) { s.cyFrom = c + (s.cyL === undefined ? up0 : s.cyL); s.cyT = s.tick; }
      const q = Math.min(1, (s.tick - s.cyT) / 120); s.cyTo = mid; s.cyL = up0; s.cyv = s.cyFrom + (mid - s.cyFrom) * (q < 0.5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q)) - up0; return;
    } else if (band) {
      const to = (s.floorY + s.ceilY) / 2 - up0; if (!(Math.abs(s.cyTo - to) < 1e-6)) { s.cyTo = to; s.cyFrom = c; s.cyT = s.tick; }
      const q = Math.min(1, (s.tick - s.cyT) / 120); s.cyv = s.cyFrom + (to - s.cyFrom) * (q < 0.5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q));
    } else if (FREECAM && s.freeMode && s.mode !== "cube" && s.mode !== "robot") {
      const L = viewLift(w, s), m = c + (s.cyL === undefined ? L : s.cyL), D = L / 80 + 2, d = s.y - m; s.cyTo = undefined; s.cyv = Math.max(115, m + (d > D ? d - D : d < -D ? d + D : 0) / (4 * (s.cyE || 10)) - L); s.cyL = L; return;
    } else { s.cyTo = undefined; const up = (s.grav > 0 ? 70 : 40) + viewLift(w, s), dn = 110 - up, to = Math.max(115, s.y > c + up ? s.y - up : s.y < c - dn ? s.y + dn : c); s.cyv = CAMTP && s.prev && Math.abs(s.y - s.prev[1]) > 45 ? to : c + (to - c) / 40; }
    s.cyL = undefined;
  }
  // GDLM_RESYNC='{"15200":{"y":1,"vy":2}}': a search tool, no rule: at that tick the player is put where a recorded GD play had him, so a route past ground we do not follow to the last
  // hundredth can be searched on from what GD did (its presses up to there must be the play's)
  const RESYNC = ENV.GDLM_RESYNC ? JSON.parse(ENV.GDLM_RESYNC) : null;
  function step(w, s, inp) {
    if (s.hd || w.base) w = frameWorld(w, s.hd || 0);
    if (inp.spNow && SPEDGE) { if (!s.p2) { if (s.mode === "spider" && s.grounded && walksOff(w, s, inp)) inp = { press: inp.press, held: inp.held }; } else if (SPEDGE2) inp = pairOff(w, s, inp); }
    const air = BALLSQUEEZE && s.mode === "ball" && s.grav < 0 && !s.grounded, y0 = s.y, x0 = s.x; let r; if (!w.hasDual) r = stepRing(w, s, inp); else { DUAL_API.BAND = BAND; r = D.dualStep(w, s, inp, stepRing, DUAL_API); }
    if (RESYNC && RESYNC[s.tick]) Object.assign(s, RESYNC[s.tick]);
    if (LINESQUASH && s.mode === "ball" && (s.grav > 0 ? !s.grounded && y0 - s.y > 1.95 * Math.abs(s.x - x0) && y0 - s.y < 2.05 * Math.abs(s.x - x0) && s.vy * -0.225 < y0 - s.y - 1 : s.grounded && s.cslXe > s.x && s.cslRise === 2) && !s.dead && !s.p2) lineSquash(w, s);
    if (air && s.grounded && s.mode === "ball" && s.grav < 0 && !s.dead && s.y < y0) ballSqueeze(w, s);
    if (AREAVAR && w.trig && needsCam(w)) camFollow(w, s);
    return r;
  }
  const feetOf = (s, h) => (s.grav === 1 ? s.y - h : s.y + h);
  // a place on a multiple of 100 exactly is in the section below it (x times the 32-bit 0.01): a line at 19500 is met after a block at 19530 (Inferno #1 91380905 in GD, 13062, two plays;
  // no other double landing of the recorded plays tells). The same as for the strip at 13200 above (one switch). GDLM_SECEDGE=0 = in the one above
  const SECK = ENV.GDLM_SECEDGE === "0" ? 0.01 : Math.fround(0.01);
  const secOf = (b) => Math.max(0, Math.floor(((b.o && b.o.x != null) ? b.o.x : (b.x0 + b.x1) / 2) * SECK));   // (what is left of x 0 is in the first one)
  // a mini player rising past the corner of a block with its feet within the landing margin (10) of the top does not die in it, though its small box, 9 as ever,
  // is in it (Nullspace 146888885 in GD, 2026-12-26, ticks 13019-13025, two planks). With its feet deeper it dies: Acheron 73667628, 3254, 3.99 from the block's side
  // (before, the box was taken as 5.4). GDLM_MINIINNER=0 = it dies in both
  const MINIINNER = ENV.GDLM_MINIINNER !== "0";
  const PADLIFT = ENV.GDLM_PADLIFT !== "0";
  // ...but a SLOPE he lands on is taken before the pad: he goes up from the slope's line (104679338 in GD, 2026-12-26, tick 371: a yellow pad on the
  // tick of the landing, .33 up). ONE sample. GDLM_PADONSLOPE=0 = from where the step left him, as on a block
  const PADONSLOPE = ENV.GDLM_PADONSLOPE !== "0";
  const PADFLIPLAND = ENV.GDLM_PADFLIPLAND !== "0";
  // ...and so is one he RIDES, when GD's collision loop meets it before the pad (100-unit sections, then the level's order): he is thrown from the
  // slope's step of that tick. Seven levels in GD (2026-12-26: 91446593, 176, -2.386; 75214901, 216, +1.047; 90809996, 2196, +3.229; 27929950, 4447;
  // 35280911, 2197; 35937985, 13965; 28794068, 390); on a slope that goes UP the pad first changes nothing, the slope
  // lifts him all the same (28794068, 390; 75214901); down one with the pad first gravity's step alone: 28794068, 1774. GDLM_PADORDER=0 = gravity's step in all
  // an upside-down UFO rising onto the tip of a ceiling slope, from past its low end, is on it once it is a unit deep, as the ship (112995381 in GD, 2026-12-26,
  // ticks 5652-5654: 0.38 and 0.92 in, still rising; the next tick on it). ONE sample. GDLM_UFOTIP=0 = at once
  const UFOTIP = ENV.GDLM_UFOTIP !== "0";
  // a mini cube falling onto a rising slope before its foot, its own feet well under the foot's level: set 10 over the foot, at rest, not on the line drawn
  // on before it, and falls on from there (76421638 in GD, 2026-12-26, tick 853: feet 9.4 under). ONE sample; with
  // his feet up to 3.2 under it he is on the line (152895958, tick 4386, 1.8; five more), the cut between, 5, is a guess. GDLM_MINIFOOT=0 = on the line
  const MINIFOOT = ENV.GDLM_MINIFOOT !== "0";
  function footCatch(s, b, h) {
    if (!s.mini || s.grav !== 1 || s.onSlope || b.up < 0 || s.vy >= 0 || s.x >= b.x0 || s.y - h > b.y0 - 5) return false;
    if (ENV.GDLM_FOOTTRACE) console.error("footcatch", s.tick, "feet under", (b.y0 - s.y + h).toFixed(3), "before", (b.x0 - s.x).toFixed(2), "y before", s.y.toFixed(3), "y0+10", b.y0 + 10);
    s.y = b.y0 + 10; s.vy = 0; s.grounded = true; return true;
  }
  const PADORDER = ENV.GDLM_PADORDER !== "0";
  function slopeFirst(w, s, b) {
    const q = s.slopeI == null || !b.o ? null : (w.base || w).objects[s.slopeI]; if (!q) return false;
    const d = Math.floor(b.o.x / 100) - Math.floor(q.x / 100); return d > 0 || (d === 0 && b.i > s.slopeI);
  }
  // a floor that has come up under him this tick (more than gravity's own step) has lifted him before the pad throws him: from its top, not from where
  // gravity alone took him (63521554 in GD, 2026-12-26, tick 2097: 0.495; 34851342, 10624: 0.372; 151575889, 3921: 0.270; 143490003, 2437: 0.253;
  // 27694897, 7881: 0.089; 152499624, 8793: 0.103). GDLM_PADRISE=0 = from gravity's step
  // ...and a cube a yellow one throws so does not turn until he falls, as a ball turned cube (Lava #5 28677296 in GD, 2026-12-28, 15566 to 15642, and 27694897, 7881 to 7942; a pink and
  // a red one on such a floor do turn him at once, 34851342 and 63521554: why is OPEN). GDLM_RISEWAIT=0 = turns at once
  const RISEWAIT = ENV.GDLM_RISEWAIT !== "0"; let riseBy = null;
  const PADRISE = ENV.GDLM_PADRISE !== "0";
  // ...by the gravity he met the pad with, a blue one has turned it by now (Lava #5 28677296 in GD, 2026-12-28, 15039: an upside-down robot a ceiling slope pushes 0.57 down; a cube on a moving block is not, 27973097, 9794).
  // GDLM_PADRISEUD=0 = by the one after
  const PADRISEUD = ENV.GDLM_PADRISEUD !== "0";
  // a spider a spider orb has just put down on a block with a pad on it is thrown from its own step too, the pad being met before the block (Haunted #2 110398067 in GD, 2027-01-01, 20642: 1873.246, not
  // 1873.5; it misses a blue orb by 0.07 later). GDLM_ORBSAT=0 = from the block's top
  const ORBSAT = ENV.GDLM_ORBSAT !== "0", orbSat = (s, m, orb) => ORBSAT && m === "spider" && !!orb && !s.wasG;
  // where a pad throws him from: sat = he sat or landed on this tick, slopeY = where gravity's step alone takes him off a slope (null: on none)
  function padFrom(w, s, b, m, sat, cubeSat, yl, yMoved, carried, gPad, slopeY, vy0) {
    if (PADORDER && m === "cube" && slopeY !== null && s.y === yl && (s.slopeRise > 0 || slopeFirst(w, s, b))) return;
    if (PADRISE && sat && !carried && s.y === yl && vy0 === 0 && (yl - yMoved) * (PADRISEUD && slopeY !== null ? gPad : s.grav) > 0.06) { if (RISEWAIT && m === "cube" && s.act === "yellow pad") riseBy = s; return; }
    if (sat && s.vy * (BALLPAD ? gPad : s.grav) > 0 && s.y === yl) s.y = yMoved - (RIDE3 && cubeSat ? carried : 0);
    if (PADSLOPE && m === "cube" && slopeY !== null && gPad === 1 && s.vy > 0 && (s.y === yl || (cubeSat && vy0 < 0)) && s.mode === m) s.y = slopeY;
  }
  const STACKLAND = ENV.GDLM_STACKLAND !== "0";
  const bySec = (a, b) => secOf(b) - secOf(a) || b.yc - a.yc || b.i - a.i;
  // GD keeps a pointer to the block the cube stood on last, so where a trigger has moved that block since, the snap compares
  // with the place it is at NOW (Dash played in GD 2026-12-24, tick 484: the platform left at x 524.8 had swung to 511.8, no
  // snap; measured from where it was at the landing the sim moved 1 unit). GDLM_SNAPNOW=0 = the place at the landing
  const SNAPNOW = ENV.GDLM_SNAPNOW !== "0";
  function snapBlockNow(w, s) {
    if (!w.dyn || !w.dyn.length) return;
    if (w._dynIxOf !== w.dyn) { w._dynIxOf = w.dyn; w._dynIx = new Map(w.dyn.map(d => [d.i, d])); }
    const d = w._dynIx.get(s.snapI);
    if (!d) return;
    const p = poseOf(w, s, d.o, d.groups, d.rots, poseCache(w, s));
    s.snapCx = (d.x0 + d.x1) / 2 + p[0] - d.o.x; s.snapCy = (d.y0 + d.y1) / 2 + p[1] - d.o.y;
  }
  // a landed cube eases into square over ~0.1 s (measured on his recording, VISUALS.md "Render vs game": 0.12 of what is left a
  // tick), so a jump off a quick landing leaves at the angle it still has, and a turned box is met at that angle (Dash's GD run:
  // the turning spider portal at tick 773 is missed). GDLM_LANDEASE=0 = square at once, any other number = that share a tick
  // a ship turns towards the way it flies, a share of the difference each tick, and its box at a turned portal, hazard or orb is
  // turned that far (four ship -> turned portal samples in GD, 2026-12-25: Geometrical Dominator tick 13903, ladder 27929950 at 3167,
  // 3618, 4037). The share is 0.0375 at every speed and size (18,000 ticks of the ladder plays in GD, 2026-12-25; it was fitted at 0.025 on
  // those four ticks before, which took Magic #2's and Submerged's turned portals a tick off). GDLM_SHIPTURN=1 = along the flight at once
  const SHIPTURN = ENV.GDLM_SHIPTURN === undefined ? 0.0375 : +ENV.GDLM_SHIPTURN;
  // the wave turns the same way: 0.0625 of the difference a tick, a mini one 0.1 (4,000 ticks of the same plays). GDLM_WAVETURN=0 = at once
  const WAVETURN = ENV.GDLM_WAVETURN !== "0";
  const WAVEBUFFER = ENV.GDLM_WAVEBUFFER === "1", SHIPBUFFER = ENV.GDLM_SHIPBUFFER === "1";
  // the share is 0.13125 x the speed's factor (0.7 / 0.9 / 1.1 / 1.3 / 1.6): 3,380 ticks of the ladder plays in GD, 2026-12-25 (4x by the rule)
  const LANDEASE = ENV.GDLM_LANDEASE === undefined ? null : +ENV.GDLM_LANDEASE, EASE = [0.7, 0.9, 1.1, 1.3, 1.6].map(f => 0.13125 * f);
  // THE CUBE'S SPIN IN THE AIR (every Run 13 play in GD, 2026-12-25): 1.7308 degrees a tick, a mini one 2.25, at every speed. Its direction is set
  // when he leaves the ground and by every orb and pad, against his gravity; a blue orb or pad sets it by the gravity from BEFORE its flip (150
  // of 150), and a gravity portal leaves it alone (81 of 82). GDLM_AIRSPIN=0 = always by the gravity of the moment, half a turn a jump
  const AIRSPIN = ENV.GDLM_AIRSPIN !== "0";
  // ...an orb turns the spin on the tick it throws him, and a button held into it one tick earlier (GD takes that orb at the end of the tick
  // before, ahead of its turn): all 37 orbs that change the spin in the run 15 plays in GD, 2026-12-26. A gravity portal met on the same
  // tick does not turn it again. It matters where a turned portal or orb is met: Golden Haze (151575889), tick 3021.
  // The state an orb was used on this tick, its spin before it, and if the press was a fresh one. GDLM_ORBSPIN=0 = one tick late
  const ORBSPIN = ENV.GDLM_ORBSPIN !== "0";
  let orbSpin = null, orbSpin0 = 0, orbFresh = true;
  // THE SPIN IS SET WHEN IT STARTS (82 community plays in GD, 2026-12-25, the logged turn of every air tick): a cube that grows or shrinks in the
  // air keeps the speed it left with (some 30 crossings), a cube thrown off a rising slope turns backwards at half speed (13 of 13), a ball
  // thrown by a pad keeps its ground roll, and one thrown by an orb turns against it at 1 / sqrt 2 (some 50). GDLM_SPINKEEP=0 = by the size of
  // the moment, a slope as an edge, and the ball's spin only changed by its gravity. On a slope the ball rolls 1 / cos(angle) as fast and keeps
  // that when it rolls off the end (1.118 and 1.414: 6 plays, 400 ticks)
  // a speed portal starts a ball's roll again: the ground's turn at the new speed, the way its gravity rolls it, whatever turn it had in the air (some 90 passes in the recorded
  // plays, all of them, from the tick after; Amethyst 119550490 in GD, 2026-12-28, 1886: the turn decides when a tilted gravity portal takes it, 1890). GDLM_ROLLSPEED=0 = it keeps its turn
  const ROLLSPEED = ENV.GDLM_ROLLSPEED !== "0";
  // a speed portal sets a ball in the air rolling, one of the speed he has as well (Galaxy #4 83315343 in GD, 2026-12-29, 8295: a cube turned ball did not turn until it met one, then -4.62 a tick). GDLM_SPEEDROLL=0 = not
  const SPEEDROLL = ENV.GDLM_SPEEDROLL !== "0"; let spdS = null, spdT = -1, spdV = 0;
  // the plain rate (not a slope's, Force #3 110772842, 5027), from the tick after the portal (all of five)
  const speedPortal = (s, b) => { s.spL = s.tick * 8 + s.sp; spdV = s.spin || 0; setSpeed(s, b.d.speed); s.used.push(b.i); spdS = s; spdT = s.tick; };
  const speedRoll = s => { const v = s.grav * 2.5 * SPEEDS[s.sp].x / SPEEDS[1].x * (s.mini ? MINISPIN : 1); s.rot += spdV - v; s.spin = v; };
  const rollAgain = (s, m) => { if (s.mode === "ball" && (m === "ball" || BALLDASH)) s.spin = s.grav * 2.5 * SPEEDS[s.sp].x / SPEEDS[1].x * (s.mini ? MINISPIN : 1); };
  // a size portal in the air gives a ball that still turns by its ground roll the new size's roll, at once; one turned by an orb or a flip keeps its turn (some 40 passes in
  // the recorded plays; Amethyst, 1960). GDLM_ROLLSIZE=0 = it keeps its turn always
  const ROLLSIZE = ENV.GDLM_ROLLSIZE !== "0";
  // a player turned cube spins by the size and gravity he has as he meets that portal, whatever a size or gravity portal met after it on the same tick makes of him (six levels in
  // GD, 2026-12-28: 33244195 10284, 73667628 4794, 12556 4886, 3979721 6789, 31462941 11559, 75191065 13261). A ball turned cube goes by those at the end of the tick (27122654 5396, 73667628 15005). GDLM_CUBEBY=0 = all do
  const CUBEBY = ENV.GDLM_CUBEBY !== "0"; let cubeBy = null, cubeSpin = 0;
  // a cube's turn in the air goes by the strength a gravity trigger (2066) has set when the turn starts, as the ball's roll; a change after that leaves it as it is (some 15,000 ticks of 12 ladder plays in GD,
  // 0.35x to 1.1x, seen 2027-01-02). GDLM_SPINGRAV=0 = the same turn at every strength
  const SPINKEEP = ENV.GDLM_SPINKEEP !== "0", SPINGRAV = ENV.GDLM_SPINGRAV !== "0", spinOf = s => (s.mini ? 2.25 : 1.7308) * (SPINGRAV && s.gmod || 1);
  // the ball an orb or a pad threw this tick
  let ballBy = null, ballPad = false;
  // A PLAYER WHO BECOMES A ROBOT, SPIDER OR UFO STARTS LEVEL (rot 0 on the portal's tick, 11 of 11 in the same plays); the ball keeps the
  // cube's turn, the ship, wave and swing start from 0 too (below). GDLM_ENTRYROT=0 = the turn he had
  const ENTRYROT = ENV.GDLM_ENTRYROT !== "0", LEVELIN = { robot: 1, spider: 1, ufo: 1 }, LEVEL0 = ENV.GDLM_LEVEL0 !== "0", TILTS = { ship: 1, wave: 1, ufo: 1 };
  const CARRY = ENV.GDLM_CARRY !== "0", CARRYMODE = ENV.GDLM_CARRYMODE !== "0";
  // the moving block under the player's feet and how far its triggers have it now (see CARRY in stepOne)
  // how far a block stands from its built height. A turned or scaled one is built afresh where it is and says mx = my = 0: read as "back at its
  // built height" it dropped the cube riding it by the whole move (Leisure 149517742 at tick 4611, a platform 164 up that an area scale 3008
  // starts to grow; the cube fell 164 in one tick). GDLM_SCALERIDE=0 = my alone
  const SCALERIDE = ENV.GDLM_SCALERIDE !== "0", upOf = b => (SCALERIDE && b.up0 !== undefined ? b.up0 : b.my || 0);
  // GDLM_SINKSLOPE: ...and the slope: a cube climbing a slope a trigger takes down goes down with it and stays on its line every
  // tick (152803582 in GD, tick 12000 on; the sim's left it two ticks in three, so a press there found no ground). =0: blocks only
  const SINKSLOPE = ENV.GDLM_SINKSLOPE !== "0";
  // a player let down on a rising slope's lone tip stands on the tip's level for a tick (CUBETIP, BALLTIP, SHIPTIP in stepOne)
  // the ball's tip (BALLTIP) holds a falling spider too: at the top on 1110, thrown at 6.312 the tick after (139168426 in GD, 2026-12-28, 10008 and 10024). GDLM_SPIDERTIP=0 = past it
  // and a robot (Bonus #4 28270854 in GD, 2026-12-29, 4588: held on a 1:2 slope's top, thrown at 1.989 the tick after; a thin line behind the top does not carry on from it). GDLM_LEGTIP=0 = not
  // and a UFO (Galaxy #4 83315343 in GD, 2026-12-29, 5921: falling after a blue orb, 1.7 under a 2:1 slope's top: on it, thrown at 5.827 the tick after). GDLM_TIPUFO=0 = not
  // an upside-down UFO thrown over a slope's peak so slowly that a tick later it is still within half a unit of it is set on the peak once more if its middle is still before it, and falls on from there
  // (113410989 in GD, 2026-12-29, 8078: thrown at 1.874 at 8077, 600.000 and 0 again 0.4 before the end; not at 2.877 and 7.217, 137210453, 8669 and 7896). GDLM_UDPEAK=0 = it flies off
  const UDPEAK = ENV.GDLM_UDPEAK !== "0", udPeak = (s, b, h, sp) => { if (UDPEAK && s.mode === "ufo" && s.grav === -1 && b.down > 0 && s.vy < 0 && -s.vy * 0.225 < 0.5 && s.x + sp.x * 0.225 < b.x1) { s.bpT = s.tick; s.bpV = 0; s.bpY = b.y0 - h; } };
  const TIPUFO = ENV.GDLM_TIPUFO !== "0";
  const SPIDERTIP = ENV.GDLM_SPIDERTIP !== "0", LEGTIP = ENV.GDLM_LEGTIP !== "0";
  // (no UFO a ceiling slope is pushing down: 33244195, 8414 to 8455)
  // the mini ball as the big one (Treasure #3 116662608 in GD, 2026-12-30, 20759-20760: 3.25 under a 1:2 roof's peak, set level with it, thrown off at 2.218 the tick after). ONE sighting; the other
  // modes' mini UNMEASURED. GDLM_BALLTIPMINI=0 = it falls past
  const BALLTIPMINI = ENV.GDLM_BALLTIPMINI !== "0";
  // a falling swing the same (TurnOmori 151247337 in GD, 2026-12-31, 2482: two 45-degree slopes, 1.35 under their peak and past it: level with it, vy 0, then 2.762). ONE sighting. GDLM_SWINGTIP=0 = it falls past
  const SWINGTIP = ENV.GDLM_SWINGTIP !== "0";
  const tipMode = (m, s) => (!s.mini || BALLTIPMINI && m === "ball") && s.vy <= 0 && !(m === "ufo" && s.cslXe !== undefined) && ((BALLTIP && m === "ball") || (SPIDERTIP && m === "spider") || (LEGTIP && m === "robot") || (TIPUFO && m === "ufo") || SWINGTIP && m === "swing" && s.grav === 1);
  const growTip = (s, b, h) => { if (!GROWTIP || s.slopeI !== b.i || !(s.vy > 0) || !(s.y - h < b.y1 - TIP_DEEP && s.y - h >= b.y1 - C.SNAP - 2)) return false; s.y = b.y1 + h; s.grounded = s.onSlope = s.slopeEdge = false; return true; };
  // a ship at a floor slope's end: 1 = done with this slope, 2 = held on the peak this tick (SHIPTIP, SHIPTIPUP, GROWTIP)
  // the tall side of a falling slope is a wall for a ship too, met with its small box (Power #5 76421638 in GD, 2026-12-29, 13305: 35 under the peak, 0.17 in). GDLM_SHIPSIDE=0 = it flies into it
  const MINISHIPTIP = ENV.GDLM_MINISHIPTIP !== "0";
  // ...a mini ship the same, its small box 4.5 each way too (Gauntlet of Water #3 81764520 in GD, run18zi, 27029: 18 under the peak, dead the tick x + 4.5 is the side, 44430.000: touching counts). GDLM_MINISIDE=0 = it flies in
  // ... 4.86 under it too (run18zr, 27168: middle 175.14, peak 180); nearer the peak UNMEASURED. GDLM_MINISIDEDEEP=15 = from 6 under it, as before
  const MINISIDE = ENV.GDLM_MINISIDE !== "0", SIDE_DEEP_MINI = +(ENV.GDLM_MINISIDEDEEP || 13.8);
  const SHIPSIDE = ENV.GDLM_SHIPSIDE !== "0", SIDE_DEEP = +(ENV.GDLM_SIDEDEEP || 15);
  // a falling full-size ship is held on a rising slope's top a tick and thrown off it with level blocks behind that top too, as the ball (our rated 142 in GD, 2027-01-01, 4313-4314: 45 degrees, 1.4 under the
  // top: on it at vy 0, then 2.222). GDLM_SHIPTIPFLAT=0 = the blocks carry it on
  const SHIPTIPFLAT = ENV.GDLM_SHIPTIPFLAT !== "0";
  function shipPeak(s, b, h, objs, wasSlope, sp) {
    if (shipTall(s, b, wasSlope, h, objs)) return 1;
    // the mini ship the same (Gauntlet of Water #3 81764520 in GD, 2026-12-31, run18zc, 14833-14835: 0.995 under a 1:2 slope's peak falling on, 1.74 under it set on it, thrown at 1.802). ONE sighting. GDLM_MINISHIPTIP=0 = it falls past
    if (s.mini && !MINISHIPTIP) return 0;
    const kk = (s.mini ? h : 15) * Math.tan(Math.atan(b.rise) / 2);
    if (wasSlope && b.up > 0 && s.x + kk > b.x1 && growTip(s, b, h)) return 1;
    if (b.up > 0 && s.x + kk > b.x1 && !wasSlope && s.vy <= (SHIPTIPUP ? sp.x * b.rise / 0.9 : 0) && !carriesOn(SHIPTIPFLAT && !s.mini && s.vy < 0 ? objs.filter(q => q.kind === "slope") : objs, b.x1, b.y1, 1, true)) return onTip(s, b, h) ? 2 : 1;
    if (SHIPSIDE && (!s.mini || MINISIDE) && b.up < 0 && s.x < b.x0 && s.y - h < b.y1 - (s.mini ? SIDE_DEEP_MINI : SIDE_DEEP) && ov(s.x - 4.5, s.x + 4.5 + 1e-4, s.y - 4.5, s.y + 4.5, b)) { s.dead = true; s.why = "slope"; s.killer = b.o; return 1; }
    return b.up < 0 && s.x - kk < b.x0 && !wasSlope && !carriesOn(objs, b.x0, b.y1, -1, true) ? 1 : 0;   // still over the peak: the rising side's tip holds it
  }
  function onTip(s, b, h) {
    if (!(s.y - h < b.y1 - TIP_DEEP && s.y - h >= b.y1 - C.SNAP - 2)) return false;
    s.y = b.y1 + h; s.vy = 0; s.grounded = true; s.onSlope = true; s.slopeRise = b.rise; s.slopeI = b.i; s.slopeEdge = true;
    return true;
  }
  // a mini cube the slope already carries up (RISEON) stays on its line to the peak itself (Power #5 76421638 in GD, 2026-12-29, 1819: 2:1, jumping at 6.8 while the slope lifts it 2.09 a tick).
  // GDLM_MINIUP=0 = set on the tip a unit before it
  const MINIUP = ENV.GDLM_MINIUP !== "0";
  // a wave safe on D tiles that comes down over a rising slope's tip is set on it for a tick, under a roof no higher than the roof lets it, and moves on from there the next
  // (GRIEF 149992717 in GD, 2026-12-29, 16464-16467: a mini one on a 6.7:1 sliver, twice: 11.8 up to the roof, then 162.987 = the tip; 29416734, 19104-19107: one that rode the slope, held at the tip twice). GDLM_WAVEDTIP=0 = it flies past
  const WAVEDTIP = ENV.GDLM_WAVEDTIP !== "0";
  // ... one flying up into it as well, its middle still under the top (GRIEF, 16464: 151.179 on the line, then 160 under the roof). GDLM_WAVETIPUP=0 = it leaves the line and flies on
  const WAVETIPUP = ENV.GDLM_WAVETIPUP !== "0";
  function waveDTip(s, b, h, objs) {
    if (!((s.vy <= 0 || WAVETIPUP && s.y < b.y1) && b.up > 0 && s.x + h * Math.tan(Math.atan(b.rise) / 2) > b.x1 && s.x - h < b.x1) || carriesOn(objs.filter(q => q.kind === "slope"), b.x1, b.y1, 1, true)) return false;
    const y = s.y; if (!onTip(s, b, h)) return false;
    for (const q of objs) if (q.kind === "solid" && !q.oneway && q.x0 < s.x + h && q.x1 > s.x - h && q.y0 >= y && q.y0 < s.y + h) s.y = q.y0 - h;
    return true;
  }
  // an upside-down one flying up into the point where a falling ceiling slope meets a climbing one by the same rhythm: over 1 deep it is set level with the point for a tick, flies free the next, is set
  // back the one after, until its box is past the point; then it rides the climbing one (Abyss of Darkness 49896559 in GD, 2026-12-31, 17316-17321: 385.43 free, 385.00, 386.30, 385.00, 386.30, the line). With a D block armed its middle may cross the falling one's line drawn on past the point (17320).
  // 0 = not there, 1 = free this tick, 2 = set on the point. ONE sighting. GDLM_WAVEUDTIP=0 = held on it all along
  const WAVEUDTIP = ENV.GDLM_WAVEUDTIP !== "0";
  // ... nor is he under a ceiling slope that falls away from the very point where a floor slope rises while his middle is still over that point: the floor slope has him, 3 / cos over its line (Digital Descent 37456092 in GD, 2027-01-01, 11139,
  // player 2, a flipped mini one: 2.3 over it; ours put it 6.7 under the other). ONE sighting. GDLM_WEDGEOVER=0 = under it
  const WEDGEOVER = ENV.GDLM_WEDGEOVER !== "0", wedgeOver = (s, b, objs, was) => WEDGEOVER && s.dArm > 0 && b.down > 0 && (was || s.x < b.x0 && s.y > b.y1) && objs.some(q => (!was || q.i === s.slopeI) && q.kind === "slope" && !q.ceil && q.up > 0 && Math.abs(q.x0 - b.x0) < 0.5 && Math.abs(q.y0 - b.y1) < 0.5);
  // a flipped mini wave on a steep floor slope is off the D blocks only a tick after the arming by where its own step took it has run out (Digital Descent 37456092 in GD, 2027-01-01, 11139-11142: lifted 1.5 clear of the last one it slides on, dead two ticks
  // after its last touch); the others by where the slope has put them (Hellgate, 6627). ONE sighting. GDLM_DKEEP=0 = every one by that
  const DKEEP = ENV.GDLM_DKEEP !== "0", offD = (s, objs) => !(DKEEP && s.mini && s.dArm > 0) && !objs.some(d => d.kind === "modifier" && d.d.mod === "waveSafe" && touching(s, d));
  const waveUD = (s, b, h, sp, objs, was) => wedgeOver(s, b, objs) || was && wedgeOver(s, b, objs, was) ? 1 : waveUDTip(s, b, h, objs, was && s.slopeEdge) || (waveUDRide(s, b, h, sp, objs) ? 1 : 0);
  // blocks an armed wave leaves alone: the one behind a slope he rides up (WAVEUDROUND, 17343 there: it does not hold his back corner), and PADTURN's
  // ... and the level one at the low end of the ceiling slope he slides down: the slope has him till his point, h tan(angle / 2) ahead, is past the end (Tidal Wave 86407629 in GD, 2027-01-01, 31223-31225: 45 degrees, 2 ticks; ours 2.07 under it at once).
  // ONE sighting. GDLM_WAVELOWEND=0 = the block
  const WAVELOWEND = ENV.GDLM_WAVELOWEND !== "0", slopeHas = (s, b, h, objs) => WAVELOWEND && objs.some(q => q.kind === "slope" && q.ceil && q.down > 0 && Math.abs(q.x1 - b.x0) < 0.5 && Math.abs(q.y0 - b.y0) < 0.5 && s.x > q.x0 && s.x + h * Math.tan(Math.atan(q.rise) / 2) <= q.x1 && Math.abs(q.y1 - (s.x - q.x0) * q.rise - h * Math.hypot(1, q.rise) - s.y) < 3);
  // a flipped wave on D tiles that leaves a ceiling while its box comes in under the side of the next, lower block is set under that one, though it moves away from it; the slope between them does not take it back up
  // (Digital Descent 37456092 in GD, 2027-01-01, 11153, player 2: from 268.875 to 264.875 and 0, ours 267.167 on the slope's line). ONE sighting. GDLM_WAVEINUNDER=0 = the slope
  const WAVEINUNDER = ENV.GDLM_WAVEINUNDER !== "0", inUnder = (s, b, h) => WAVEINUNDER && s.mode === "wave" && s.grav === -1 && s.vy < 0 && s.dArm > 0 && !b.oneway && !(b.dyn && b.ty) && s.y <= b.y0 && s.y + h > b.y0 && s.x + h > b.x0 && s.x + h - SPEEDS[s.sp].x * C.DTS <= b.x0 && s.riseT !== s.tick - 1 && ((s.y = b.y0 - h), (s.vy = 0), (s.grounded = true));
  const waveSkips = (s, b, h, objs) => inUnder(s, b, h) || slopeHas(s, b, h, objs) || s.udwT === s.tick - 1 && s.grav === -1 && b.x1 < s.x && b.y0 < s.y + h || PADTURN && s.vy * s.grav < 0 && wavePad(s, objs, b);
  function waveUDTip(s, b, h, objs, was) {
    if (!WAVEUDTIP || s.grav !== -1 || !(s.dArm > 0)) return 0;
    if (s.udTipT === s.tick) return s.udTipK;
    const near = (o, q) => o.kind === "slope" && o.ceil && o.down > 0 && q.down < 0 && Math.abs(o.x1 - q.x0) < 0.5 && Math.abs(o.y0 - q.y0) < 0.5;
    const r = b.down > 0 ? objs.some(q => q.kind === "slope" && q.ceil && near(b, q)) ? b : null : objs.find(o => near(o, b));
    if (!r || s.x + h * Math.tan(Math.atan(r.rise) / 2) <= r.x1 || s.x - h >= r.x1) return 0;
    const deep = s.y + h - r.y0; if (deep <= 0 || deep > C.SNAP + 2) return 0;
    s.udTipT = s.tick; if (was || deep <= TIP_DEEP) return s.udTipK = 1;
    s.y = r.y0 - h; s.vy = 0; s.grounded = true; s.onSlope = true; s.slopeRise = r.rise; s.slopeI = r.i; s.slopeEdge = true;
    return s.udTipK = 2;
  }
  // a wave slides on a D-tiled face to the last tick its box is over the block, judged from where it was: a mini one at 3x moves 3.9 a tick, more than its half (GRIEF 149992717 in GD,
  // 2026-12-29, 15671: 2.3 past the roof's end, still under it). GDLM_WAVEEND=0 = only while its centre is outside the block after the move
  const WAVEEND = ENV.GDLM_WAVEEND !== "0", wasOver = (s, b, h, y0, up) => WAVEEND && s.dArm > 0 && !(b.dyn && b.ty) && (up > 0 ? y0 + h <= b.y0 + 0.1 : y0 - h >= b.y1 - 0.1);
  // the cube at a tip (CUBETIP in stepOne): 0 = not there, 1 = the slope leaves it alone, 2 = held on the tip
  function cubeTip(s, b, h, objs) {
    if (s.mini && !MINITIP) return 0;
    const kk = h * Math.tan(Math.atan(b.rise) / 2);
    const peak = q => q.kind === "slope" && !q.ceil && q !== b;
    if (b.up > 0 && s.x + kk > b.x1 - (MINIUP && s.vy > 0 && s.riseT >= s.tick - 1 ? 0 : TIPNEAR) && s.x - h < b.x1 && (s.vy <= 0 || s.mini) && (objs.some(q => peak(q) && q.up < 0 && Math.abs(q.x0 - b.x1) < 0.5 && Math.abs(q.y1 - b.y1) < 0.5) || (TIP2 && !carriesOn(CUBETIPFLAT ? objs.filter(q => q.kind === "slope") : objs, b.x1, b.y1, 1, true)))) {
      return onTip(s, b, h) ? 2 : 1;
    }
    if (b.up < 0 && s.x - kk < b.x0 && objs.some(q => peak(q) && q.up > 0 && Math.abs(q.x1 - b.x0) < 0.5 && Math.abs(q.y1 - b.y1) < 0.5)) return 1;
    return 0;
  }
  // the upside-down robot is held and thrown there as the ball below is (Lava #2 28794068 in GD, 7432-7433: -1.289 past a 1:2 slope's end). GDLM_ROBOTTIP=0 = it stands
  const ROBOTTIP = ENV.GDLM_ROBOTTIP !== "0";
  // the ball's tip (BALLTIP) upside down: flying up past the low end of a ceiling slope that nothing sloped carries on from, it is held at the tip a
  // tick and thrown off at -2.222, a level block behind the tip or not (snow 137210453 in GD, 2026-12-26, ticks 260-262; the sim had put it
  // on the block). ONE sighting. GDLM_UDBALLTIP=0 = the block takes it
  function udBallTip(s, b, objs, h, y, wasSlope, sp) { const m = s.mode;
    if (s.grav === 1 || s.mini || !(b.down > 0)) return false;
    if (s.cslEdge === b.i && s.cslXe === undefined) { s.cslEdge = undefined; s.y = Math.min(s.y, b.y0 - h); s.grounded = false; s.vy = -launchOff(b.rise, sp, 0, m); return true; }
    if (wasSlope || s.vy < 0 || s.cslXe !== undefined || s.x + 15 * Math.tan(Math.atan(b.rise) / 2) <= b.x1 || s.x - h >= b.x1 || y + h <= b.y0 + TIP_DEEP || y + h > b.y0 + C.SNAP + 2 ||
        objs.some(q => q !== b && q.kind === "slope" && q.ceil && Math.abs(q.x0 - b.x1) < 0.5 && Math.abs((q.down > 0 ? q.y1 : q.y0) - b.y0) < 0.5)) return false;
    s.y = b.y0 - h; s.vy = 0; s.grounded = true; s.cslRise = b.rise; s.cslEdge = b.i; return true;
  }
  // a flying portal's band: its height round the portal, its floor down to the grid, unless the portal has GD's "disable grid snap" on (key 370): centred on it then (Vertical Collab 2
  // 152895958 in GD, 2026-12-29, 18670-18684: a ship portal at y 945, roof 1095, not 1080). GDLM_NOGRIDSNAP=0 = always down to the grid
  const NOGRIDSNAP = ENV.GDLM_NOGRIDSNAP !== "0";
  function bandLow(o, H) { const lo = o.y - H / 2; return Math.max(0, NOGRIDSNAP && o.props && String(o.props[370]) === "1" ? lo : Math.floor(lo / 30) * 30); }
  // the feet are too far under a rising slope's foot for the slope to take the player (SLOPE_FOOT, UFODEEP: in the floor slopes of stepOne)
  const SLOPE_FOOT = ENV.GDLM_SLOPE_FOOT !== "old";
  // ... and a mini ship along the floor, its middle under the slope's lowest level, is not taken when its foot point is past the slope's start either: Halloween #1
  // 75243812 in GD, 2026-12-26, tick 6675 (two plays): feet 15 under a 2:1 slope's start, it flies on; the simulation lifted it 15.9. GDLM_SHIPLOW=0 = lifted
  const SHIPLOW = ENV.GDLM_SHIPLOW !== "0";
  // ... the UFO from 11.4 under it (Geometrical Dominator, 14916), not from 16.6 (snow 137210453 in GD, 2026-12-28, 8165: it dies in the block under the slope); the cut between is a guess.
  // GDLM_UFOCUT=17 = the ship's
  const UFOCUT = +(ENV.GDLM_UFOCUT || 14);
  const underFoot = (s, m, h, b) => SHIPLOW && m === "ship" && s.mini && b.up > 0 && s.y < b.y0 && s.y - h < b.y0 - LAND || !SLOPE_OLD && LAND && b.up > 0 && SLOPE_FOOT && s.x + h * Math.tan(Math.atan(b.rise) / 2) < b.x0 && s.y - h < b.y0 - (UFOFOOT && m === "ufo" && !(MINIUFOFOOT && s.mini) ? Math.min(UFOCUT, UFODEEP) : (SHIPDEEP && m === "ship" && !s.mini) ? UFODEEP : LAND);
  // a ship or UFO climbing a floor slope is not lifted by a block level with the slope's high end just behind it, the UFO not by the one under
  // the slope that follows either (SHIPRIDE, UFORIDE)
  // a ship riding up a floor slope is not lifted onto a block that ends under the slope's line, a post inside its high end (Stalemate Redux 37398911 in GD, 12301: 2.4 up onto
  // an upright line's end, and half the slope's launch after it). GDLM_SLOPEPOST=0 = set on it
  const SLOPEPOST = ENV.GDLM_SLOPEPOST !== "0";
  const postUnder = (m, s, b, objs) => SLOPEPOST && m === "ship" && s.grav === 1 && b.x1 - b.x0 < 5 && objs.some(q => q.i === s.slopeI && q.kind === "slope" && !q.ceil && q.up > 0 && b.x0 > q.x0 && b.x0 < q.x1 && b.y1 <= q.y0 + (b.x0 - q.x0) * q.rise + 0.5);
  // a cube riding a floor slope is not set on an upright line's end at the slope's own end, up or down (Plasma Pulse Finale 38655495 in GD, 2989: 0.5 over the high end, it stays
  // on the slope's top; 3639, mini: level with the low end, it goes on down the slope and jumps from it). GDLM_POSTBY=0 = it stands on the line
  const POSTBY = ENV.GDLM_POSTBY !== "0";
  const postBy = (m, s, b, objs) => POSTBY && m === "cube" && s.grav === 1 && b.x1 - b.x0 < 3 && objs.some(q => q.i === s.slopeI && q.kind === "slope" && !q.ceil && (Math.abs(b.y1 - q.y1) < 0.6 && Math.abs((b.x0 + b.x1) / 2 - (q.up > 0 ? q.x1 : q.x0)) < 3 || Math.abs(b.y1 - q.y0) < 0.6 && Math.abs((b.x0 + b.x1) / 2 - (q.up > 0 ? q.x0 : q.x1)) < 3));
  // falling past the low end of a falling floor slope, his middle beyond it and his box still in the slope's: the block under the slope, level with that end, does not hold his back edge
  // (Vertical Collab 2 152895958 in GD, 2026-12-28, 12646: a robot, 1.27 over the block; Sakupen Hell 23262780, 10065: a mini UFO, 1.38). With no slope there GD lands him on slivers down
  // to 0.03 (151 of 152). Upside down UNMEASURED. GDLM_PASTEND=0 = he lands
  const PASTEND = ENV.GDLM_PASTEND !== "0";
  // ... nor is a thin upright post at a rising slope's high end a floor for a cube falling past it: the slope's tip has him once he is a unit deep, a tick later (Time #2 32614529 in GD,
  // 12717-12719: at rest on 165, then 11.58, the jump with the slope's part). GDLM_POSTTIP=0 = on the post
  const POSTTIP = ENV.GDLM_POSTTIP !== "0";
  // a robot the same (Force #3 110772842 in GD, 2026-12-29, 6537-6539: 0.58 deep, at rest on 555, then 2.402 off the 1:2 slope's tip); a ball the same, 8246 there: 0.58 deep, at rest a tick later, the tap with the slope's part.
  // GDLM_POSTROBOT=0 = on the post
  const POSTROBOT = ENV.GDLM_POSTROBOT !== "0";
  // ... but a ball that such a slope let pass (SLOWBALL) is set back on the top of the block under it and stopped on the very next tick, but does not stand there (a held button does not turn it) (Cursed #3 69487890 in GD, 2026-12-29, 10928, two plays: 2.0 and 1.0 under
  // the block's top, on it, then falling on from rest, the button held in one of them). Seen at this one spot. GDLM_SLOWLAND=0 = past it
  const SLOWLAND = ENV.GDLM_SLOWLAND !== "0";
  const pastSlope = (m, s, b, objs, h) => s.grav === 1 && s.vy < 0 && s.x > b.x1 - (m === "ball" ? 3 : 0) && m !== "wave" && objs.some(q => q.kind === "slope" && !q.ceil && s.x > q.x1 - (m === "ball" && q.up > 0 ? 3 : 0) && s.x - h < q.x1 &&
    (q.up < 0 ? PASTEND && s.x > b.x1 && Math.abs(q.y0 - b.y1) < 0.5 && q.x1 - b.x1 > -0.1 && q.x1 - b.x1 < 4 : POSTTIP && (m === "cube" || POSTROBOT && (m === "robot" || m === "ball")) && !s.mini && b.x1 - b.x0 < 3 && Math.abs(q.y1 - b.y1) < 0.6 && Math.abs((b.x0 + b.x1) / 2 - q.x1) < 3));
  // (these three stand outside stepOne to keep it under V8's size limit, tests/fast_states.js)
  const slowPast = (s, b) => { if (s.x > b.x1) { if (!(s.slBn >= s.tick - 1)) s.slB = s.tick; s.slBn = s.tick; } };
  const slowLand = (s, b, objs, h) => { if (!(SLOWLAND && s.slB === s.tick - 1 && s.y - h < b.y1 && s.y - h >= b.y1 - LAND && pastSlope("ball", s, b, objs, h))) return false; s.y = b.y1 + h; s.vy = 0; return true; };
  const soloPortal = (s, o) => { if (s.p2) s.soloY = o.y; s.soloFree = !!o.props && String(o.props[111]) === "1"; };
  // a ball going along a 2:1 slope that meets the end of an upright line there, level with the slope's end, is put on it at once and thrown the tick after with the slope's launch
  // for the ticks it was on: up a floor slope on top (Sonic Wave 26681070 in GD, 2026-12-28, 8010: 12.0 up, 9.798), pushed down by a ceiling slope under it (the same play, 8047: 12.6
  // down, -6.940 after 17 ticks; 104679338, 2067: 12.4 down, -4.491 after 11). Not on 45 degree and 1:2 slopes (27786218 5521, 4243988 7954). Upside down and mini UNMEASURED. GDLM_BALLPOST=0 = past it
  const BALLPOST = ENV.GDLM_BALLPOST !== "0";
  // a spider going up a floor slope is put on a piece that starts before the slope's end and stands over it, on the first tick its own box (27 wide) meets it, however deep, and thrown
  // the tick after with the slope's launch (139168426 in GD, 2026-12-28, 3315: 10.72 deep, 0.15 over the end, 7.405; 9987: 10.68 deep, over the last of six slopes drawn on one spot,
  // 6.312). A post level with the end does not (28794068, 1996). Mini and upside down UNMEASURED. GDLM_SPIDERPOST=0 = past it
  const SPIDERPOST = ENV.GDLM_SPIDERPOST !== "0";
  function spiderPost(s, b, h, objs, sp) {
    if (!SPIDERPOST || !s.slT || s.bpT !== undefined || s.grav !== 1 || s.mini || !(s.x + h > b.x0) || s.x > b.x0) return false;
    let a = null, e = null; for (const q of objs) if (q.kind === "slope" && !q.ceil && q.up > 0 && q.i === s.slopeI) a = q;
    if (!a || b.x0 >= a.x1 || a.x1 - b.x0 > 6 || Math.abs(b.y1 - a.y1) > 4) return false;
    for (const q of objs) if (q.kind === "slope" && !q.ceil && q.up > 0 && Math.abs(q.x1 - a.x1) < 0.5 && Math.abs(q.y1 - a.y1) < 6 && (!e || q.i > e.i)) e = q;
    if (b.y1 < e.y1 + 0.1 || s.y - h > b.y1) return false;
    s.y = b.y1 + h; s.vy = 0; s.grounded = true; standOn(s, b); s.bpT = s.tick; s.bpV = launchOff(a.rise, sp, s.slT, "spider"); return true; }
  function ballPost(s, b, h, objs, sp) {
    if (s.mode === "spider") return spiderPost(s, b, h, objs, sp);
    if (!BALLPOST || !s.slT || s.x >= b.x0 || b.x1 - b.x0 >= 3 || s.grav !== 1 || s.mini) return false;
    for (const q of objs.byKind ? objs.byKind.body : objs) { if (q.kind !== "slope" || q.rise < 1.9 || Math.abs((b.x0 + b.x1) / 2 - q.x1) >= 3) continue;
      if (!q.ceil && q.up > 0 && s.bpT === undefined && s.slopeI === q.i && Math.abs(b.y1 - q.y1) < 0.6) { s.y = b.y1 + h; s.vy = 0; s.grounded = true; standOn(s, b); s.bpT = s.tick; s.bpV = launchOff(q.rise, sp, s.slT, "ball"); return true; }
      if (q.ceil && q.down > 0 && Math.abs(b.y0 - q.y0) < 0.6 && s.y + h > b.y0 && s.x > q.x0) { s.y = b.y0 - h; s.vy = 0; s.bpT = s.tick; s.bpV = -launchOff(q.rise, sp, s.slT + 1, "ball"); return true; } }
    return false; }
  const postThrow = s => { if (s.bpT === s.tick) return; if (s.bpY !== undefined) { if (!s.act && s.grav === -1) { s.y = s.bpY; s.vy = 0; } s.bpT = s.bpV = s.bpY = undefined; return; } if (!s.act && (s.mode === "ball" || s.mode === "cube" || s.mode === "spider" || s.mode === "ship" || s.mode === "ufo") && (!s.grounded || s.bpV * s.grav > 0)) { s.vy = s.bpV; if (s.mode === "ship") { s.boost = true; s.cslXe = s.cslEdge = undefined; } if (s.bpV * s.grav > 0) s.grounded = s.onSlope = s.slopeEdge = false; } s.bpT = s.bpV = undefined; };
  // (a thin post half a unit higher than the slope's end counts as level with it: Death #4 33244195 in GD, 2026-12-28, 8438-8441: on up the slope to its own end, 193.5, then thrown). GDLM_CARRYTOL=0.5 = it lifts him
  const CARRYTOL = +(ENV.GDLM_CARRYTOL || 0.6);
  // a swing goes up past a block or a thin line level with the slope's high end as the ship does (Force #3, 21049: a line of 1.5 at the end of a 45-degree one)
  const climbsPast = (m, s, b, objs) => postUnder(m, s, b, objs) || swingFoot(m, s) && objs.some(q => q.i === s.slopeI && q.kind === "slope" && !q.ceil && q.up > 0 && Math.abs(q.y1 - b.y1) < CARRYTOL && b.x0 > q.x1 - 2 && b.x0 < q.x1 + 0.5) || (m === "ship" ? SHIPRIDE : UFORIDE && m === "ufo") && s.grav === 1 && objs.some(q => q.i === s.slopeI && q.kind === "slope" && !q.ceil && q.up > 0 &&
    ((Math.abs(q.y1 - b.y1) < CARRYTOL && Math.abs(q.x1 - b.x0) < 0.5) || (m === "ufo" && Math.abs(q.y0 - b.y1) < 0.5 && Math.abs(q.x0 - b.x0) < 0.5)));
  // the speed on a floor slope: the slope's own, but a ship's or UFO's going up is at least 2 with the button down and 0 without
  // ... a ship let go that still flies up at more than some 5 (9 rides of the ladder plays in GD at 5.37 and more keep it, 19 at 4.715 and less are at 0 from the first tick) keeps its own speed on a climbing slope, falling off by gravity, moves on by it on the tick of the throw, and is not slowed by a smaller throw (Slaughterhouse 27690100 in GD,
  // 2027-01-02, 11844-11863: 7.897 to 6.867 up a 2:1 slope at 4x, 135.795 after the top at 134.273). ONE play. GDLM_SHIPCOAST=0 = 0 without the button
  const SHIPCOAST = ENV.GDLM_SHIPCOAST !== "0";
  // (not one a portal made of a cube on the slope: that one has no speed of its own, the same play, 13095)
  const coast = (s, vy) => SHIPCOAST && vy > 5 && (rodeOn || !(s.slT > 0)) ? (s.coT = s.tick, vy) : 0;
  const climbV = (m, s, b, held, vy, slopeV) => m === "swing" && b.up > 0 ? 0 : (m === "ship" ? SHIPRIDE : UFORIDE && m === "ufo" && s.grav === 1) && b.up > 0 ? (held ? Math.max(vy, 2) : m === "ship" ? coast(s, vy) : 0) : slopeV;
  // an upright player's head on a falling or rising ceiling slope (CEILHEAD in stepOne): dead
  // a mini UFO flying up under a ceiling slope that climbs away dies once the line is less than 15 over its middle, though its own half is 9 (Sakupen Hell 23262780 in GD,
  // two plays: 14.79 and 14.70 dead, 15.20 the tick before alive, 1:2 slopes at 0.5x). GDLM_MINIUFOHEAD=0 = its own box
  const MINIUFOHEAD = ENV.GDLM_MINIUFOHEAD !== "0";
  // ... not a cube going up a floor slope beside it with his middle over the ceiling slope's flat top (Power #5 76421638, 14481: 0.002 under that top, on which he had just stood).
  // Reasoned, UNMEASURED in GD. GDLM_HEADOVER=0 = dead
  const HEADOVER = ENV.GDLM_HEADOVER !== "0";
  // ... and a cube that comes up under the low end of a ceiling slope falling the way it runs, its middle past that end but its box not (Haunted Gauntlet #2 110398067 in GD, 2026-12-31, 11051: 0.72 in alive,
  // 2.23 in dead, at 7 a tick; no such cube lives in the last three plays of every level, those that do have the slope the other way round; alive 1.77 in with 0.2 of its width left there: our dual lab GDLM 79's saved route, 15723, played to its end in GD 2026-12-31. Between them UNMEASURED: 2 in, 3 of its width). ONE death; mini, robot and upside down UNMEASURED. GDLM_HEADEND=0 = goes on
  const HEADEND = ENV.GDLM_HEADEND !== "0";
  // ... and one whose front has just reached the high end of a ceiling slope that falls the way it runs, its middle under that end's level and nearer the slope's line, drawn on before it, than 15 / cos (Firework 75206202 in GD,
  // 2027-01-01, 16096: 0.6 under the end, 8 too near, dead the tick its box meets it). ONE death; mini, other modes and the slope the other way round UNMEASURED. GDLM_HIGHTIP=0 = goes on
  const HIGHTIP = ENV.GDLM_HIGHTIP !== "0";
  // ... a falling one too (Leisure 149517742 in GD, 2027-01-02, 1352: a 1:2 slope, his middle 0.1 under its high end's level, falling at 6.3, dead the tick his front is 0.23 in). Within 1 under that level only: one 30 under it beside a 2:1 slope is pushed down along it (151677971, 3006); between them UNMEASURED. ONE death. GDLM_HIGHTIPFALL=0 = a rising one only
  const HIGHTIPFALL = ENV.GDLM_HIGHTIPFALL !== "0";
  // ... and a cube in free flight that sinks more slowly than a ceiling slope comes down ahead of it: dead on the first tick it is too near (Plasma Pulse Finale 38655495 in GD, 2027-01-02, 11445: a 2:1 slope at
  // 2x, 0.99 too near). The slope pushes down only one that became an upright cube just before, by a mode or gravity portal: 14 meetings in all recorded plays, 0.13 to 3.47 too near, each 0 to 10 ticks after it, all alive.
  // Between 10 ticks and Plasma's long flight UNMEASURED; with an H block near it is pushed too (151677971). A 1:2 slope does not touch one in free flight at all (Digital Descent 37456092, 15374, 0.18 to 0.4 too near; Power #5 76421638, 14900, up to 1.25); a 45-degree one UNMEASURED, taken as a steep one. TWO deaths (93878047, 20707: his front at a 2:1 slope's foot). s.upT: the last tick he was no upright cube, or was pushed down. GDLM_FALLHEAD=0 = always pushed down along it
  const FALLHEAD = ENV.GDLM_FALLHEAD !== "0";
  function headOnSlope(s, b, h, m) {
    if (m === "ship") return shipTall(s, b, false, h);
    if (s.slowL === -1 - b.i) return true;   // slowEnd: done with this slope
    if (MINIUFOHEAD && m === "ufo" && s.mini && s.grav === 1 && s.vy > 0 && b.down < 0 && s.x > b.x0 && s.y + 15 > b.y0 + b.rise * (s.x - b.x0)) { s.dead = true; s.why = "slope"; s.killer = b.o; return true; }
    if (FALLHEAD && m === "cube" && !s.mini && s.grav === 1 && b.down > 0 && s.vy <= 0 && !(s.hArm > 0) && s.cslXe === undefined && s.slopeI !== b.i) {
      const px = s.x + h * Math.tan(Math.atan(b.rise) / 2), lim = px > b.x0 && px < b.x1 ? slopeBottom(b, s.x, undefined, true, h) : null;
      if (lim !== null && s.y + h > lim) { if (s.tick - s.upT <= 12) { s.upT = s.tick; return false; } if (b.rise < 0.75) return true; s.dead = true; s.why = "slope"; s.killer = b.o; return true; }
    }
    if (!((m === "cube" || m === "robot" || m === "spider") && s.grav === 1 && (s.vy > 0 || HIGHTIPFALL && m === "cube" && b.down > 0 && s.x < b.x0 && s.y > b.y1 - 1) && !(HSLOPE && s.hArm > 0))) return false;
    if (HEADEND && m === "cube" && !s.mini && b.down > 0 && s.x > b.x1 && s.x < b.x1 + 12 && s.y + h > b.y0 + 2 && s.y < b.y0) { s.dead = true; s.why = "slope"; s.killer = b.o; return true; }
    if (HIGHTIP && m === "cube" && !s.mini && b.down > 0 && s.x + h > b.x0 && s.x < b.x0 && s.y + h > b.y0 && s.y < b.y1 && s.y > b.y1 + b.rise * (b.x0 - s.x) - h * Math.hypot(1, b.rise)) { s.dead = true; s.why = "slope"; s.killer = b.o; return true; }
    if (!(s.vy > 0)) return false;
    const k = h * Math.tan(Math.atan(b.rise) / 2), px = b.down > 0 ? s.x + k : s.x - k, lim = px > b.x0 && px < b.x1 ? slopeBottom(b, s.x, undefined, true, h) : null;
    if (lim === null || !(s.y + h > lim)) return false;
    if (HEADOVER && s.y > b.y1) return true;
    s.dead = true; s.why = "slope"; s.killer = b.o; return true;
  }
  // a D block arms the wave against the blocks of the same tick: it lies still on a D-tiled face (Inferno #3 75603568 in GD, 6265 and 6480: 545.0, speed 0,
  // where the sim went in 1.95 and out again every other tick and left the face up to 1.95 too far on). GDLM_DNOW=0 = armed a tick late
  const DNOW = ENV.GDLM_DNOW !== "0";
  // a wave flying down along a falling 45-degree ceiling slope dies when its box comes within 0.3 of the line (GD: Sakupen Hell 23262780, 2345, 0.294 off,
  // on the first tick the boxes met). GDLM_WAVEUNDER=0 = flies on. Slopes made of thorns only (that one is a 363): along a plain one a wave lives 0.23 off for 16 ticks, until it turns
  // up into it (Halloween #1 75243812 in GD, 2026-12-26, 9313-9329; read first as a death at the tip). GDLM_THORNUNDER=0 = plain ones kill too
  const THORNUNDER = ENV.GDLM_THORNUNDER !== "0";
  const WAVEUNDER = ENV.GDLM_WAVEUNDER !== "0";
  // ...but not where the slope before it runs on into it in one line: 28794068, 9759, lived 0.8 into the second of two. GDLM_WAVERUN=0 = dead there too
  const WAVERUN = ENV.GDLM_WAVERUN !== "0";
  function waveUnder(s, b, h, m, objs, bot, was) {
    if (!was && levelFirst(s, b, objs, h, bot)) return true;
    if (!(WAVEUNDER && (!THORNUNDER || SPIKY.has(b.o.id)) && m === "wave" && s.vy < 0 && s.grav === 1 && b.down > 0 && Math.abs(b.rise - 1) < 0.01 && !(s.dArm > 0) && s.x + h > b.x0 && s.x < b.x0 && s.y + h > b.y0 && s.y - h < b.y1)) return false;
    if (s.y + h < b.y1 - (s.x + h - b.x0) - 0.3 || WAVERUN && objs.some(o => o.kind === "slope" && o.ceil && o.down > 0 && Math.abs(o.x1 - b.x0) < 0.5 && Math.abs(o.y0 - b.y1) < 0.5)) return false;
    s.dead = true; s.why = "slope"; s.killer = b.o; return true;
  }
  // a UFO coming off the low end of a ceiling slope while its box already touches a flatter one that falls on from there is put on that one's line,
  // drawn on before its start, not thrown off the first (Inferno #3 75603568 in GD, 5008: 545.319 with vy -3.29, gravity only; a 2:1 slope, then a
  // 1:2 one 7.5 on). The ship, the mini and the other way up UNMEASURED. GDLM_NEXTCEIL=0 = thrown off
  const NEXTCEIL = ENV.GDLM_NEXTCEIL !== "0";
  function nextCeil(s, b, h, m) {
    if (!(NEXTCEIL && m === "ufo" && s.grav === 1 && !s.mini && b.down > 0 && s.cslXe !== undefined && s.vy < 0 && (s.cslXe === b.x1 || s.cslRise > b.rise) && s.x + h > b.x0 && s.y + h > b.y0 && s.y - h < b.y1)) return null;
    const px = s.x + h * Math.tan(Math.atan(b.rise) / 2);
    return px < b.x0 && (s.cslXe === b.x1 || s.x + h * Math.tan(Math.atan(s.cslRise) / 2) > s.cslXe) ? b.y1 + (b.x0 - px) * b.rise : null;
  }
  // ... and a mini ship held up a slope: level with its top for a tick, its own speed kept (Gauntlet of Water #3 81764520 in GD, 2027-01-01, 19081: 3.515, moved on by it on the tick of the throw). ONE
  // sighting; full size UNMEASURED. GDLM_TOPOWN=0 = it stops for that tick
  const TOPOWN = ENV.GDLM_TOPOWN !== "0";
  const topV = (m, s, b, inp, vy) => TOPOWN && m === "ship" && s.mini && inp.held && vy > 0 ? vy : m === "ship" && !inp.held ? coast(s, vy) : m === "ufo" && UFOTOP && inp.held ? climbV(m, s, b, true, vy, 0) : 0;   // held at a slope's top for a tick (UFOTOP)
  function standOn(s, b) { s.gI = b.dyn ? b.i : undefined; s.gMy = upOf(b); }
  // a robot a pad throws is not held up by the button, also when it lands, jumps and meets the pad in one tick (Blissful Anguish 150410719 in GD, 2026-12-28, tick 8806:
  // 10.4, 10.206, 10.012 with the button down). GDLM_PADROBOT=0 = the jump's hold goes on over the pad's speed
  const PADROBOT = ENV.GDLM_PADROBOT !== "0";
  // ... not when the button goes down on the ground on the very tick he meets the pad: the jump's hover then goes on with the pad's speed (Plasma Pulse Finale 38655495 in GD, 2027-01-02, 10357-10382: 16.000 for 25
  // ticks, into the roof). One that hovers for a while is let go as above (Force #3 110772842, 6206: 36 ticks in, a pink pad), and so is one whose held button jumps on landing (150410719). ONE sighting. GDLM_PADHOVER=0 = the throw falls off at once
  let freshNow = false; const PADHOVER = ENV.GDLM_PADHOVER !== "0";
  // ... and a hover that a gravity portal has stopped is only paused: with the button still down, a pad lets it go on, at the pad's speed, for the ticks that were left (Plasma Pulse Finale 38655495 in GD, 2027-01-02,
  // 13736 jump, 13776 the portal, 13790 a yellow pad on the tick he leaves a teleport: 12.800 until 13816, 40 + 27 = the 67 of every hover). ONE sighting. GDLM_HOVERREST=0 = the throw falls off at once
  const HOVERREST = ENV.GDLM_HOVERREST !== "0", hoverOn = s => { const n = s.hovL; if (!HOVERREST || n === undefined) return false; if (n === -s.tick) return true; s.hovL = undefined; if (n < 0 || s.robotLet || s.grounded || !(s.hover >= C.ROBOT_HOVER)) return false; s.hover = n; s.hovL = -s.tick; return true; };   // (-tick: two pads met in one tick)
  // the solids are met one after another, so once he stands on one, a block whose top is lower is no longer touched: neither compared with
  // nor remembered (151575889 in GD, 2026-12-25: tick 1504 stands on a line at 150 with a block's top at 149.28 under it, and the jump off it
  // snaps from the line at 1599). GDLM_LOWLAND=0 = every top he came down on in the tick
  const LOWLAND = ENV.GDLM_LOWLAND !== "0";
  function stoodOn(s, list) {
    let top = -Infinity;
    return list.filter(b => { const f = s.grav === 1 ? b.y1 : -b.y0; if (f < top - 1e-6) return false; top = f; return true; });
  }
  // ... but one whose top is a little lower and that GD meets FIRST is landed on for a moment, before the higher one lifts him: the jump snap compares with it and
  // goes on from it (152755949 in GD, 2026-12-26, tick 9052: a block 0.4 lower on its way up; 151475804, 4820, two plays: a line 0.5 lower: no snap, the
  // simulation went 1.49 on). GDLM_LOWFIRST=0 = only the higher one
  const LOWFIRST = ENV.GDLM_LOWFIRST !== "0";
  function lowFirst(s, h, body, list, y0) {
    const g = s.grav, f = feetOf(s, h) * g, f0 = (y0 - g * h) * g;
    for (const b of body) { if (b.kind !== "solid" || b.oneway || list.includes(b) || !(b.x0 < s.x + h && b.x1 > s.x - h)) continue;
      const top = g === 1 ? b.y1 : -b.y0; if (top < f - 1e-6 && top > f0 && top - f0 <= LAND) list.push(b); }
  }
  // while the picture still turns after a mirror portal (45, 46) the jump snap pushes its full step forward, wherever the take-off was: demon world 72540 in GD
  // (1016, 13 units past the portal: +1 for -0.59) and 199761 (3048, 75 past, two plays: +1 for 0.415); 267 past and more it is as ever (6 landings). The Hell zone 142942, 4214: 32.5 before its middle it turns already, so its box is over 35 wide.
  // Forward in 10 landings, up to 84 ticks past, either way up; back in the
  // one at 144 ticks (142942, 5421). Taken as forward for 120 ticks from the portal's edge, then back until 150; from 209 on it is as ever. GDLM_MIRRORSNAP=0 = no matter
  const MIRRORSNAP = ENV.GDLM_MIRRORSNAP !== "0";
  function flipping(w, s) {
    if (!w.mirrors) { let on = false; w.mirrors = w.objects.filter(o => o.id === 45 || o.id === 46).sort((a, b) => a.x - b.x).filter(o => { const to = o.id === 45, f = to !== on; on = to; return f; }); }
    for (const o of w.mirrors) { const n = (s.x + 33 - o.x) / ((SPEEDS[s.sp] || SPEEDS[1]).x / 4); if (n > 0 && n < 150 && Math.abs(s.y - o.y) < 150) return n < 120 ? 1e3 : -1e3; }
    return 0;
  }
  // on a 1:2 slope the jump snap neither moves him nor forgets nor remembers: a cube that rides one from a block to its end and is thrown off there, the next block under him already, is snapped on
  // the block he lands on then against the one from before the slope (Death #3 43537990 in GD, 2027-01-02, 1549: +1.00, 120 on and 30 up from it). A 45-degree slope makes him forget
  // (34447420, 1315; 9229228, 11417; GDLM 120, 35479, above); a 2:1 one by the same rule, UNMEASURED. ONE sighting of the 1:2. GDLM_SLOPEMEM=0 = every slope forgets
  const SLOPEMEM = ENV.GDLM_SLOPEMEM !== "0";
  const slopeMem = s => { if (!SLOPEMEM || !(Math.abs(s.slopeRise) < 0.9)) { if (ENV.GDLM_SLOPESNAP !== "old") s.snapI = undefined; } else s.snapSl = s.tick; };
  function applySnap(w, s, b) {
    if (SLOPEMEM && s.snapSl === s.tick) return;
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    if (s.snapI !== undefined && s.snapI !== b.i && !s.snapNo && !(s.snapSl === s.tick - 1)) {
      if (SNAPNOW) snapBlockNow(w, s);
      const P = SNAP_PAT[s.sp] || SNAP_PAT[1], mx = P.max, side = s.mini && s.sp >= 1 && s.sp <= 3 ? 90 : P.side;
      const dx = cx - s.snapCx, dy = (cy - s.snapCy) * s.grav;
      const hit = (Math.abs(dx - side) <= mx && Math.abs(dy - 30) <= mx) || (Math.abs(dx - P.far) <= mx && Math.abs(dy + 30) <= mx) ||
        (Math.abs(dx - P.near) <= mx && Math.abs(dy - 60) <= mx);
      if (hit) { const tx = cx + (MIRRORSNAP && flipping(w, s) || s.snapD); s.x = Math.abs(tx - s.x) > mx ? s.x + Math.sign(tx - s.x) * mx : tx; if (F32X) s.x = Math.fround(s.x); }
    }
    s.snapI = b.i; s.snapCx = cx; s.snapCy = cy; s.snapD = s.x - cx + turnLag(w, s, b); s.snapNo = b.oneway || undefined;
  }
  function waveHeadOn(s, surf, ceil) {
    const k = Math.sign(s.vy) * (s.mini ? 2 : 1);
    const a = (ceil ? Math.atan(k) - Math.atan(surf) : Math.atan(surf) - Math.atan(k)) * 180 / Math.PI;
    return a > 67.5;
  }
  // a wave's face carries on past b's end (a seam to the next block of the same face is not an end)
  function faceGoesOn(objs, b, x) {
    for (const c of objs) if (c !== b && c.kind === "solid" && c.x0 <= x && x <= c.x1 && (Math.abs(c.y1 - b.y1) < 0.5 || Math.abs(c.y0 - b.y0) < 0.5)) return true;
    return false;
  }
  // an object a trigger moves along is asked where it is, not where it was built: a multi-activate gravity portal carried 113 units with the player was forgotten on the tick it acted and
  // acted again on the next (Force #3 110772842 in GD, 2026-12-29, 11659-11660). GDLM_USEDMOVED=0 = where it was built
  const USEDMOVED = ENV.GDLM_USEDMOVED !== "0";
  function usedNear(w, s, lim) { const O = w.objects, out = []; let c = null; for (const i of s.used) { if (O[i].x > lim) out.push(i);
    else if (USEDMOVED && w.dyn && w.dyn.length) { const B = w.base || w, M = B.dynOf || (B.dynOf = new Map(B.dyn.map(b => [b.i, b]))), b = M.get(i);
      if (b && poseOf(w, s, b.o, b.groups, b.rots, c || (c = new PoseCache(new Map())))[0] > lim) out.push(i); } } return out; }
  // Parts of stepOne kept as functions of their own: V8 never optimizes a function over 61,440 bytes of bytecode, and a stepOne past that
  // runs every tick at half speed (2026-12-25; tests/fast_states.js measures it, PERF.md "The size of stepOne").
  // the vertical speed of one tick, by mode
  // a force block's push comes after the tick's gravity and speed cap: a cube falling through one goes at 15 + the push (apokalipszis 143490003 in GD,
  // 2026-12-25, ticks 9756-9770: 1.8 a tick, -16.800; Dash, ticks 21511-21521: 0.945, 15.945). GDLM_FORCECAP=0 = capped with it
  const FORCECAP = ENV.GDLM_FORCECAP !== "0";
  // ...and a ship pushed past its fall limit keeps going faster, then comes back 0.086 a tick instead of being cut to the limit (143490003 in GD, 2026-12-26,
  // ticks 9768-9800: -8.4 to -15.24 through the block, then -15.154, -15.068). GDLM_FORCEFLY=0 = cut to it
  // The push is weighed by the mode that spends it, not the one that touched the block: the cube's last touch pushed the ship by the ship's share (9768)
  const FORCEFLY = ENV.GDLM_FORCEFLY !== "0", FORCE_SHIP = ENV.GDLM_FORCESHIP === "old" ? 1 : FORCEFLY ? 0.4697 : 0.469;
  // a UFO takes 0.6 of it too (Amethyst 119550490 in GD, 2026-12-28, ticks 2551-2580: 0.013 a tick where the cube's push is 0.022). GDLM_FORCEUFO=0 = the cube's
  const FORCEUFO = ENV.GDLM_FORCEUFO !== "0";
  // 0.58, read off apokalipszis 143490003 in GD, 12462-12478 (0.335 of 0.578 a tick, both under and over its 2g switch; Amethyst's 0.013 fits), and from the push on it is not cut to its
  // speed limit: 8 + 0.335 the tick after a pad, then -8.541, -8.747. GDLM_FORCEUFO2=0 = 0.6, and cut
  const FORCEUFO2 = ENV.GDLM_FORCEUFO2 !== "0";
  // a mini UFO takes 1.25 times that (GRIEF 149992717 in GD, 2026-12-29, 20949-20974: 0.326 of 0.45 a tick); other mini modes UNMEASURED. GDLM_FORCEMINI=0 = the same share
  const FORCEMINI = ENV.GDLM_FORCEMINI !== "0";
  const forceShare = m => (FORCEUFO2 && FORCEUFO && m === "ufo" ? 0.58 : m === "ball" || m === "spider" || m === "swing" || (FORCEUFO && m === "ufo") ? 0.6 : m === "robot" ? 0.9 : m === "ship" ? FORCE_SHIP : 1);
  // a mini swing takes 0.616 and is not cut to its limit either (Force #3 110772842 in GD, 2026-12-30, 20994-21016: 0.277 of 0.45 a tick, -5.070 to -15.305). ONE pass; the full-size
  // swing's 0.6 is still a guess. GDLM_FORCESWING=0 = 0.6, and cut
  const FORCESWING = ENV.GDLM_FORCESWING !== "0";
  // a mini ship gets 1.25 of it too, as the mini UFO (Society 127323087 in GD, 2027-01-01, 17553: 0.045 a tick more than the sim's). GDLM_FORCEMINISHIP=0 = as a big one
  const FORCEMINISHIP = ENV.GDLM_FORCEMINISHIP !== "0";
  const forceOf = (s, m) => ((FORCEUFO2 && m === "ufo" || FORCESWING && m === "swing") && !s.dashing && (s.boost = true), FORCEFLY ? Math.round(s.fPend * (FORCESWING && s.mini && m === "swing" ? 0.616 : forceShare(m)) * (FORCEMINI && s.mini && (m === "ufo" || FORCEMINISHIP && m === "ship") ? 1.25 : 1) * 1000) / 1000 : s.fPend);
  function speedOf(w, s, inp, m, sp, bugGrav, noGrav) {
    if (s.dashing) {
      // GD's PlayerObject::startDashing (gdsolver's port of the disassembly, dp/src/dp/upd.hpp): the line is the ring's angle on
      // screen, a = -rot (+180 for flipX), mirrored into (-90, 90], clamped to +-70; dy per x = sin a / |cos a| (tan), and the
      // player's gravity plays no part (an upside-down cube on Dash's -45 degree ring at block 444 dashes UP over the wall).
      // GDLM_DASH_OLD=1 = the old rule (sin, times the gravity)
      s.vy = ENV.GDLM_DASH_OLD === "1" ? Math.sin(-s.dashAngle) * sp.x / 0.9 * s.grav : dashSlope(s.dashDeg || 0) * sp.x / 0.9;
    } else if (m === "ship") {
      // gdp updateJump: vy += -a * g * dts * flip * b. "Falling" uses the speed's own gravity.
      // GD's playerIsFallingBugged: the switch is at +2g in WORLD terms, also upside down (gdsolver
      // measured it: flipped, the player-frame threshold is -2g, not a mirror of the upright one)
      // Upside down, the ship (held or released) mirrors it like the UFO (2026-11-26, auto lab v13 probe log, tick 17297: a flipped
      // ship released at vy -1.22 pulls 0.069 a tick, the 0.8 factor, where the world-frame rule gave 1.2).
      // GDLM_SHIP_FLIP=old = the old rule.
      // Only in a level with "Fix Gravity Bug" on (w.fixGrav, see makeWorld): the mains and the user's ToE2 / Hexagon /
      // Deadlocked runs keep the world-frame rule (their released flipped ships pull 1.2 below 2g).
      // a ship riding down a falling slope has no speed of its own in GD, only the line's: held, it leaves from 0 (Fexty 25449475, 4085 to 4093: 0.108; UFOs the
      // same). GDLM_RIDEZERO=0 = from the slope's speed
      if (RIDEZERO && inp.held && s.onSlope && s.grav === 1 && s.slopeRise < 0 && s.vy < 0) s.vy = 0;
      const falling = s.grav < 0 && (w.base || w).fixGrav && ENV.GDLM_SHIP_FLIP !== "old" ? s.vy * s.grav <= 2 * sp.g : s.vy * s.grav <= 2 * sp.g * bugGrav;
      // a released ship falling past the down cap with the accelerating flag kept (s.boost) is pulled back as if held (+0.086 a
      // tick at 1x size): GLUNGUS GD run 3, 2026-12-16, ticks 6408-6440, -10.14 back to -7.77. GDLM_SHIPOVER=old = gravity
      const over = !inp.held && s.boost && SHIPOVER && s.vy * s.grav < (s.mini ? -7.529 : C.SHIP_DOWN);
      // ...and its mirror: a held ship thrown past the up cap (a red pad, 10.08) comes back at 0.069 a tick, let go at 0.103 as ever: Astro
      // III (144922805) in GD, 2026-12-25, ticks 116-122. GDLM_SHIPOVERUP=0 = held pulls it up still (the old rule)
      const overUp = inp.held && SHIPOVERUP && s.vy * s.grav > (s.mini ? 9.412 : C.SHIP_UP);
      const a = overUp ? 0.8 : inp.held || over ? -1 : (falling ? 0.8 : 1.2), bb = inp.held && !over && !overUp ? (falling ? 0.5 : 0.4) : 0.4;
      // a gravity trigger scales the fall only, not the pull of a held ship (sky highway 150404577 in GD, 2026-12-28, 256-884, at 0.7: held 0.108 falling and 0.086 rising as ever,
      // let go 0.048 and 0.072; a swing's pull is scaled both ways: 137210453). GDLM_SHIPPULL=0 = scaled too
      s.vy = q3(s.vy - a * C.SHIP_G * (SHIPPULL && a < 0 ? 1 : s.gmod || 1) * C.DTS * s.grav * bb / (s.mini ? 0.85 : 1));
      clampFly(s, inp.held);
    } else if (m === "ufo") {
      // gravity 0.086 while falling or slow, 0.129 while rising fast (gdsolver's UfoModel). Upside down the threshold is
      // the mirror (+2g in the player's frame): the auto lab's v10 probe log, a flipped UFO from rest pulls 0.086 a tick
      // where the world-frame rule gave 0.129 (PHYSICS.md "The auto beat lab log"). Only with "Fix Gravity Bug" (w.fixGrav). GDLM_UFO_FLIP=old = the old rule.
      const falling = s.grav < 0 && (w.base || w).fixGrav && ENV.GDLM_UFO_FLIP !== "old" ? s.vy * s.grav <= 2 * sp.g : s.vy * s.grav <= 2 * sp.g * bugGrav;
      s.vy = q3(s.vy - (falling ? 0.4 : 0.6) * C.SHIP_G * (s.gmod || 1) * C.DTS * s.grav / (s.mini ? 0.85 : 1));
      clampFly(s);
    } else if (m === "wave") {
      // straight lines, up while held and down when not: one unit up per unit forward (45 degrees),
      // two for mini (gdsolver; the user's Deadlocked video: a mini wave's trail is 2.00:1). y moves
      // vy * 0.225 a tick and x speed * 0.25, hence the 0.25 / 0.225.
      // GD keeps the wave's y speed at +-speed (what a following mode inherits, no mini factor) and
      // moves y by the line itself
      const dir = s.grav * (inp.held ? 1 : -1);
      s.vy = dir * sp.x; s.waveDy = dir * sp.x * C.DT * (s.mini ? 2 : 1);
    } else if (m === "swing") {
      // a press flips gravity (SWINGNOW), keeping 80% of the speed; gravity 0.086; |vy| <= 8
      if (s.swingPend && (SWINGNOW || !inp.press)) { s.swingPend = false; s.grav = -s.grav; s.vy *= 0.8; s.grounded = false; s.act = "swing"; }
      s.vy = q3(s.vy - (s.mini ? 0.6 : 0.4) * C.SHIP_G * (s.gmod || 1) * C.DTS * s.grav);
      // a red orb or red pad throws it past its cap of 8 until it has slowed down by itself (the orb lab: 126 and 202 high)
      if (s.boost && (!SWINGORB || Math.abs(s.vy) <= C.SHIP_UP && !(SWINGFLOOR === m && s.vy * s.grav <= C.SHIP_DOWN))) s.boost = false;
      if (!s.boost) s.vy = Math.max(-C.SHIP_UP, Math.min(C.SHIP_UP, s.vy));
    } else if (!noGrav) {
      // cube: the speed's gravity; ball and spider 0.6 x 0.958; robot 0.9 x the speed's
      const g = (m === "ball" || m === "spider" ? C.SHIP_G * 0.6 : m === "robot" ? sp.g * 0.9 : sp.g) * (s.gmod || 1);   // gravity trigger 2066
      s.vy = q3(s.vy - g * C.DTS * s.grav);
      if (dropUp !== s && s.vy * s.grav < -C.MAX_FALL) s.vy = -C.MAX_FALL * s.grav;
      dropUp = null;
    }
  }
  // a time warp slows what gravity does in the tick, not the 0.8 a swing keeps when it turns round (Strange #3 99230232 in GD, 2026-12-29, 14593: 1.097 -> 0.775 at a warp of 0.8,
  // ours 0.818). GDLM_WARPSWING=0 = both
  const WARPSWING = ENV.GDLM_WARPSWING !== "0";
  // ... and a fall is slowed first and rounded to a thousandth once, not twice (Haunted Gauntlet #2 110398067 in GD, 2026-12-31, 7168-7240: a robot at 1x under 0.3 gravity and a 0.75 warp loses 0.044 a
  // tick, 0.04366 rounded; 0.058 x 0.75 gave 0.043). GDLM_WARPROUND=0 = twice
  const WARPROUND = ENV.GDLM_WARPROUND !== "0";
  const warped = (s, vy0, tw) => { const v = WARPSWING && s.act === "swing" ? vy0 * 0.8 : vy0, m = s.mode;
    if (WARPROUND && (m === "cube" || m === "robot" || m === "ball" || m === "spider")) { const g = (m === "ball" || m === "spider" ? C.SHIP_G * 0.6 : m === "robot" ? SPEEDS[s.sp].g * 0.9 : SPEEDS[s.sp].g) * (s.gmod || 1) * C.DTS * s.grav; if (q3(vy0 - g) === s.vy) return q3(vy0 - g * tw); }
    return q3(v + (s.vy - v) * tw); };
  // a cube on a slope stands square to the slope, not to the grid, and leaves it turned that way (91446593 in GD, 2026-12-26, ticks 62-177: 135 on a
  // falling 45-degree slope, 45 on after its pad, so it met a turned speed portal a tick sooner). GDLM_SLOPETURN=0 = square to the grid
  // It turns there more slowly than on flat ground: 0.0603 of what is left a tick at x speed 0.7, 0.0772 at 0.9, 0.1351 at 1.6 (900 ticks of 12
  // plays, the same to the fourth digit; 1.1 and 1.3 between them by the curve through the three)
  const SLOPETURN = ENV.GDLM_SLOPETURN !== "0";
  const EASESLOPE = [0.7, 0.9, 1.1, 1.3, 1.6].map(f => 1 / (11.42 / f + 0.262));
  // the drawn turn of the player after a tick (GD's hitbox of a turned cube follows it)
  // a cube thrown off a slope spins back at half speed, also when it goes through a portal on that tick (76421638 in GD, 2026-12-26, tick 742, a
  // teleport portal: -1.125 a tick, and a small turned spike that kills the upright cube at 1695). GDLM_SPINPORTAL=0 = as after a jump
  const SPINPORTAL = ENV.GDLM_SPINPORTAL !== "0";
  // ... but one that jumps on the very tick of the portal turns as after any jump (Gauntlet of World #1 83313115 in GD, run18zk, 11470: a size portal, 2.25 a tick on, the mini cube's turn he jumped with). GDLM_JUMPPORTAL=0 = half speed back
  // A robot or a spider a portal makes a cube in the air does not turn on that tick (196 of 198 in the plays; the two that do took a pad on it); a ship, UFO, wave or swing
  // does. Plasma Pulse Finale 38655495, run17d, 2448: 1.7 degrees, still 0.16 at a turned cube portal 1000 ticks on, met a tick late. GDLM_WALKCUBE=0 = it turns at once
  // ... and a cube a ceiling slope carries along turns towards the slope's own angle meanwhile, as one that stands on it (same level, 1039-1051). GDLM_CARRYTURN=0 = it spins on
  const CARRYTURN = ENV.GDLM_CARRYTURN !== "0"; let carryRise = 0;
  const udCarried = (s, b, h, bot) => { if (!UDCARRY || s.mini || !(b.down > 0) || s.vy >= 0 || s.y + h <= bot || s.y + h > bot + C.SNAP + 2) return false; s.y = bot - h; s.udC = s.tick; carryRise = b.rise; return true; };   // out of stepOne for its size
  const WALKCUBE = ENV.GDLM_WALKCUBE !== "0";
  const JUMPPORTAL = ENV.GDLM_JUMPPORTAL !== "0"; let jumpS = null;
  // a robot and a spider lean on a slope to the slope's own angle, straighten on the flat, both at the cube's pace, and in the air by 0.021878 x the
  // speed's factor a tick (1,400 slope ticks and 3,500 in the air of the recorded plays; Lava #2 28794068: 7 degrees left when it met a turned 2x
  // portal at 6707, a tick before the upright one). GDLM_LEAN=0 = always upright
  // GD takes the player over on the first tick 40 or more past the last object (61 cleared plays, 40.00 to 42.35); w.endX is 90 past it and read in some 130
  // places, so only the ladder's tools end there: GDLM_ENDGD=1, set by themselves
  const ENDCUT = ENV.GDLM_ENDGD === "1" ? 50 : 0;
  const LEAN = ENV.GDLM_LEAN !== "0", LEANF = [0.7, 0.9, 1.1, 1.3, 1.6];
  // the square a landing cube turns to is picked from its turn cut to whole degrees, a tie going toward 0 (45.6 turns back, -135.9 on), and the turn is
  // then brought within 360 either way, by 720: 5,623 landings of the recorded plays in GD (27732941, 1944: 10 degrees off from there on, so a turned
  // speed portal was met a tick late). GDLM_LANDINT=0 = the turn as it is
  const LANDINT = ENV.GDLM_LANDINT !== "0";
  // a cube that walks off an edge still turns square on its first tick in the air, the spin starts the tick after. GDLM_EDGESPIN=0 = at once
  const EDGESPIN = ENV.GDLM_EDGESPIN !== "0";
  // a ball that becomes a cube in the air stays level until he falls faster than 0.25, upside down 2.1 (47 of 47 portals in the recorded plays; Plasma Pulse
  // 38655495, 3448 to 3474: 45 degrees off at the next turned portal). GDLM_CUBEWAIT=0 = he turns at once
  const CUBEWAIT = ENV.GDLM_CUBEWAIT !== "0";
  // ...but upside down 0.25 as well in a level with GD's "fix gravity bug" on, whose test of falling is mirrored (152685340 in GD, 13198: turns from 0.28 on). GDLM_WAITFIX=0 = 2.1 there too
  const WAITFIX = ENV.GDLM_WAITFIX !== "0", WAITUD = +(ENV.GDLM_WAITUD || 2.1);
  // an upside-down cube set under a ceiling slope for one tick (it jumps off it, or meets a block's end there) turns toward the slope's angle that tick, not to
  // the square (Future demoness 9229228, 1710: 4.5 degrees off from there, so a turned blue pad was met a tick early at 1761). GDLM_CEILTURN=0 = square
  const CEILTURN = ENV.GDLM_CEILTURN !== "0";
  // a ball turned over in the air rolls 0.85 / 1.2 = 0.7083 of its ground roll, not 1 / sqrt 2 (over 180,000 ticks of the ladder plays, every speed, both sizes): 0.2 degrees over
  // a flight, enough to meet a turned portal a tick early (Fire #1 27732941 in GD, 5773: 0.02 short of it). GDLM_ROLLAIR=0 = 1 / sqrt 2
  const ROLLAIR = ENV.GDLM_ROLLAIR === "0" ? Math.SQRT1_2 : 0.85 / 1.2;
  // ... times the strength a gravity trigger (2066) has set when he turns over; a change after that leaves the roll as it is (7,600 ticks of the ladder plays: 0.5 -> 0.354, 0.6 -> 0.425, 0.82 -> 0.581;
  // Force #3 110772842, 15853, CHAOTIC 151677971, 21818, Astro 139882519, 8492). GDLM_ROLLGRAV=0 = the same roll at any strength
  const ROLLGRAV = ENV.GDLM_ROLLGRAV !== "0", rollAir = s => ROLLGRAV && s.gmod !== undefined ? ROLLAIR * Math.abs(s.gmod) : ROLLAIR;
  // the wave meets a turned hazard with its own box turned as it is drawn, as the cube does (Acheron 73667628 in GD, 2026-12-28, 8356: turned 23 degrees, 0.19 in; upright 0.1
  // short of it). GDLM_WAVEHAZ=0 = its box upright
  const WAVEHAZ = ENV.GDLM_WAVEHAZ !== "0";
  const ROLLK = ENV.GDLM_ROLLK !== "0";
  // an orb that turns gravity, taken by a button already held as the ball reaches it, turns its roll round a tick sooner than one pressed in the orb (86 of 86 such orbs in the
  // ladder plays, 528 of 528 pressed ones do not): 3.3 to 6.7 degrees on, so a turned teleport portal is met a tick sooner (Athanatos 75455747 in GD, 2026-12-28, 13945 and
  // 14092). Any other orb too: it shows only when the ball rolled the other way (a pink one, Power #5 76421638, 5174; 17 more show nothing; not on the tick it only turns ball: 89496627, 1954, 119544028, 3427). GDLM_ROLLHELD=0 = both alike
  const ROLLHELD = ENV.GDLM_ROLLHELD !== "0";
  // the turn a dash hides goes on by 16 degrees a drawn frame (every 4th tick), the first frame left out: 4 a tick - 16 (cube and ball, every speed and size, 40 to 2,280 degrees, in some 60 dashes
  // of the ladder plays, 2026-12-29). GDLM_DASHFRAME=0 = 3.85 a tick
  // GD keeps a dashing player's own speed at 0, so a dash up past a block's corner lands on the block as a falling cube does, once the feet are within 10 of its top, and dashes on from there
  // (Acid #2 127028328 in GD, 2026-12-29, 4751: feet 9.92 under the top, set on it, up 9.92 at once; 15.1 under a tick before, not). A cube only: a mini spider lifted so by a rising block stays in the air, 139168426, 2605. GDLM_DASHLAND=0 = only a level or falling dash
  const DASHLAND = ENV.GDLM_DASHLAND !== "0";
  const DASHFRAME = ENV.GDLM_DASHFRAME !== "0";
  const dashOn = s => { if (!DASHFRAME) return (s.dashTurn || 0) + s.grav * 3.85; if (DASHSTART) return dashDir(s); return (s.dashTurn === undefined ? -16 * s.grav : s.dashTurn) + (s.tick % 4 === 3 ? 16 * s.grav : 0); };
  // The hidden turn keeps the way the dash began, whatever gravity does in it (Tidal Wave 86407629, 30509-30558; Firework 75206202, 1576; 29094196, 3314: -1669 in GD, ours -960), and a dash over before its first
  // drawn frame has turned nothing (86407629, 22900; 75206202, 17935: 0, ours 16). The way is kept in the turn itself, a millionth of a degree off a multiple of 16. GDLM_DASHSTART=0 = by the gravity of the moment
  const DASHSTART = ENV.GDLM_DASHSTART !== "0";
  function dashDir(s) { let v = s.dashTurn === undefined ? (1e-6 - 16) * s.grav : s.dashTurn; const d = Math.sign(v - 16 * Math.round(v / 16)) || s.grav; if (s.tick % 4 === 3) v += 16 * d; return !s.dashing && v * d < -8 ? 0 : v; }
  // a dashing ball does not roll: it is drawn at the dash's angle and shows the hidden turn at its end, then rolls as on the ground (21 dashes, the same plays). GDLM_BALLDASH=0 = it rolls on
  const BALLDASH = ENV.GDLM_BALLDASH !== "0";
  // a ball whose far side touches a block starts its roll again, flat, the way its gravity rolls it (27 spots in the ladder plays: 13519, 2633; 27448202, 21583; 38427291, 7694). GDLM_HEADROLL=0 = it keeps its turn
  const HEADROLL = ENV.GDLM_HEADROLL !== "0";
  // a spider pad that sets a ball down in the air (vy 1, no landing on that tick) turns its roll about as a gravity change does, also when its gravity stays the same (CHAOTIC 151677971 in GD, 2026-12-29,
  // 20597: -2.202, not 3.109; 110 ticks on a turned gravity portal is met a tick sooner for it). GDLM_PADAIRSPIN=0 = it rolls on
  const PADAIRSPIN = ENV.GDLM_PADAIRSPIN !== "0";
  // a pad throws it with the flat roll, off a slope too (26618473, 8953; 27786218, 5807; 29094196, 12394, and 10 more). GDLM_PADFLAT=0 = the slope's
  const PADFLAT = ENV.GDLM_PADFLAT !== "0";
  // an orb or a flip that took the slope's roll off leaves it off for the next one (108855943, 1785). GDLM_ROLLFLAT=0 = back on. A ball on a ceiling slope rolls by that slope's
  // steepness, not by the last floor slope's (the same play, 2028). GDLM_ROLLCSL=0 = by the floor's
  // held by a flat ceiling block at the low tip of a ceiling slope, already stopped the tick before, a ball rolls flat; one that flies into the slope takes the slope's roll (108855943, 2059;
  // 75455747, 7744; 105693414, 9763; into the slope: 4259126, 5583; 26681070, 6930). NOT explained: 27786218, 5954 rolls by the slope. GDLM_ROLLLEVEL=0 = the slope's in all
  const ROLLLEVEL = ENV.GDLM_ROLLLEVEL !== "0";
  const levelTip = (s, py0) => ROLLLEVEL && s.cslXe !== undefined && !s.rollVy && Math.abs(s.y - py0) < 0.05;
  const ROLLFLAT = ENV.GDLM_ROLLFLAT !== "0", ROLLCSL = ENV.GDLM_ROLLCSL !== "0";
  // across a teleport up or down a ship and a wave turn towards the way they came as on any tick, so nearly straight up or down (3.75 % of it for the ship): 49 of 54
  // recorded ship teleports and 29 of 34 of the wave's to 0.05 degrees, the others in turned play or with a gravity flip. Avernus 89496627 in GD, 2026-12-29, 11920: 5 degrees less
  // tilt, a turned gravity portal met a tick later. GDLM_TPTURN=0 = the ship along its flight at once, the wave not at all
  const TPTURN = ENV.GDLM_TPTURN !== "0";
  // the angle an old dash ended at is gone once a mode that tilts has flown since: a wave turned ball starts at 0 and does not spin, not at that angle (Abyss of Darkness 49896559 in GD, 2026-12-31,
  // 21315: 0, ours 210; it took a turned gravity portal a tick early for it, 21783). GDLM_DASHSTALE=0 = it comes back
  const DASHSTALE = ENV.GDLM_DASHSTALE !== "0";
  // ... and once it was a robot or a spider, which lean (Zodiac 52374843 in GD, 2027-01-02, 4302: a robot on a slope made a cube goes on from its -5, ours from a dash's 40 long before; a turned wave
  // portal met two ticks later for it, 4414). ONE sighting. GDLM_DASHSTALELEG=0 = it comes back
  const DASHSTALELEG = ENV.GDLM_DASHSTALELEG !== "0";
  // on a slope a ship and a swing turn to the slope's own angle, faster the faster they run, as the UFO (every ladder play in GD with its turn logged, 2027-01-02: some 4,500 ticks of the ship, 160 of the swing,
  // floors and ceilings, 45 degrees, 2:1 and 1:2, big and mini, 0.5x to 4x, to 0.0001; the ship half the UFO's share). TurnOmori 151247337, 2567: 6 degrees off, a turned speed portal met a tick late. GDLM_SHIPSLOPETURN=0 = along the flight
  const SHIPSLOPETURN = ENV.GDLM_SHIPSLOPETURN !== "0", SHIPSHARE = [0.03039, 0.03899, 0.04755, 0.05607, 0.06877];
  const slopeUnder = (s, dy) => !(Math.abs(dy) > 0.05) ? 0 : downS === s && downT === s.tick ? -downB.rise * downB.down : s.cslXe !== undefined ? s.cslRise * ((s.cslXe > 0) === (s.cslY0 < 0) ? 1 : -1) : s.onSlope ? s.slopeRise : 0;
  const SWINGLEVEL = ENV.GDLM_SWINGLEVEL !== "0";
  function turnOf(s, m, sp, px0, py0, grav0, press, w) {
    if (DASHSTALELEG && (m === "robot" || m === "spider") && s.mode !== m && !s.dashing) s.dashTurn = undefined;
    // looks only: half a turn per jump, square on landing
    // a ship, wave or UFO that becomes a cube or ball starts level, a ball that becomes a cube at 0 or, upside down, at 180; the cube keeps
    // its turn into the ball (158 portals in the ladder plays in GD, 2026-12-25). GDLM_LEVEL0=0 = it keeps the turn it had
    // the swing as well, upside down at 180 as a cube and at 0 as a ball (all 13 such portals of the ladder plays in GD, 2027-01-02). GDLM_SWINGLEVEL=0 = it keeps its tilt
    const reset = LEVEL0 && s.mode !== m && (((TILTS[m] || SWINGLEVEL && m === "swing") && (s.mode === "cube" || s.mode === "ball")) || (m === "ball" && s.mode === "cube"));
    if (reset) { s.rot = (m === "ball" || m === "swing" && s.mode === "cube") && s.grav < 0 ? 180 : 0; if (DASHSTALE && TILTS[m] && !s.dashing) s.dashTurn = undefined; }
    // ... and a cube made on a ceiling slope turns with the slope from that tick on (2921: 173.921 = a tick of its share of the way from 180 to 135)
    if (reset && SWINGLEVEL && m === "swing" && s.mode === "cube" && s.grav < 0 && s.cslXe > 0) { const A = Math.atan(s.cslRise) * 180 / Math.PI; s.rot -= A * EASESLOPE[s.sp]; s.spin = undefined; return; }
    if (CUBEWAIT) {
      if (s.mode !== "cube" || s.grounded || s.dashing || (m === "cube" && s.act)) s.rotW = undefined;
      else if (m === "ball") s.rotW = 1;
      if (riseBy === s) { s.rotW = 1; riseBy = null; }
      if (s.rotW && (s.grav > 0 ? s.vy < -0.25 : s.vy > (WAITFIX && (w.base || w).fixGrav ? 0.25 : WAITUD))) s.rotW = undefined;
      if (s.rotW) { s.spin = undefined; return; }
    }
    if (s.mode === "ship" || SWINGLEAN && s.mode === "swing") {
      const dx = s.x - px0, dy = s.y - py0, near = Math.abs(dx) + Math.abs(dy) < 30 || TPTURN && Math.abs(dx) < 10;
      const to = SHIPTURN === 1 || !near ? -Math.atan2(s.vy * C.DTS, sp.x * C.DT) * 180 / Math.PI : -Math.atan2(dy, dx) * 180 / Math.PI;
      const rd = SHIPSLOPETURN && SHIPTURN !== 1 && m === s.mode && near ? slopeUnder(s, dy) : 0;
      if (rd) s.rot += (-Math.atan(rd) * 180 / Math.PI - s.rot) * (m === "ship" ? SHIPSHARE : UFOTURN)[s.sp]; else
      s.rot = SHIPTURN === 1 || !near ? to : (m === s.mode ? s.rot : 0) + (to - (m === s.mode ? s.rot : 0)) * SHIPTURN;
    }
    else if (WAVETURN && s.mode === "wave") {
      const dx = s.x - px0, dy = s.y - py0, from = m === "wave" ? s.rot : 0;
      if (Math.abs(dx) + Math.abs(dy) < 30 || TPTURN && Math.abs(dx) < 10) s.rot = from + (-Math.atan2(dy, dx) * 180 / Math.PI - from) * (s.mini ? 0.1 : 0.0625);
    }
    // A UFO LEANS BACK as it rises (every tick of Bloodbath, Supreme Lab and Acheron in GD, 5,000 ticks to 0.0008 degrees): 0.0175 of the way a tick to
    // 0.4 of its flight's angle, falling to 5.73 degrees (0.1 rad) at most; level on entry, 0.1 on its first tick. A turned portal meets it by that box
    // (gravity portals a tick later without: 10565740, 11221 and 11604; 126113673, 12008). GDLM_UFOLEAN=0 = always upright
    else if (UFOLEAN && s.mode === "ufo") {
      const dx = s.x - px0, dy = s.y - py0, from = m === "ufo" ? s.rot : 0, a = 0.4 * Math.atan2(dy, dx) * 180 / Math.PI, F = 5.7296;
      // on a slope it turns to the slope's own angle, faster the faster he runs (22 plays, 700 ticks, floors and ceilings, both gravities, 45 degrees, 2:1 and 1:2, to 0.0005
      // at 0.5x to 3x; 4x carried on, UNMEASURED). Athanatos 75455747 in GD, tick 5708: 36 degrees off a ceiling slope, a turned teleport portal met a tick later 80 ticks after. GDLM_UFOSLOPETURN=0 = the lean
      const rd = UFOSLOPETURN && m === "ufo" && Math.abs(dy) > 0.05 ? s.cslXe !== undefined ? s.cslRise * ((s.cslXe > 0) === (s.cslY0 < 0) ? 1 : -1) : s.onSlope ? s.slopeRise : 0 : 0;   // (cslY0 < 0: a floor slope ridden upside down)
      if (rd) s.rot = from + (-Math.atan(rd) * 180 / Math.PI - from) * UFOTURN[s.sp];
      else if (m !== "ufo") s.rot = s.vy > 0 ? 0.1 : s.vy < 0 ? -0.1 : 0;
      else if (Math.abs(dx) + Math.abs(dy) < 30) s.rot = from + ((s.grav > 0 ? Math.max(a, -F) : Math.min(a, F)) - from) * 0.0175;
    }
    // THE BALL ROLLS (Vertical Collab 2 152895958 and WORLDWIDE 145352194 in GD, 2026-12-25, every tick of 2,630): on the ground 2.5 degrees
    // a tick at 1x, 3.11 at 2x (with the x speed), the way its gravity rolls it; in the air it keeps its spin, a gravity change makes it
    // 1 / sqrt 2 of that the same way as before the change; a player who turns ball in the air does not spin until he lands. A mini
    // ball rolls 1.25 times as fast: measured on 2,000 ticks of the ladder plays (Deadlocked's tick 8997 agrees). GDLM_BALLSPIN=0 = turned like the cube
    else if (BALLDASH && BALLSPIN && s.mode === "ball" && (s.dashing || s.dashTurn !== undefined)) {
      const n = dashOn(s); if (s.dashing) { s.rot = s.dashDeg || 0; s.dashTurn = n; } else { s.dashTurn = undefined; s.rollK = 1; s.spin = s.grav * 2.5 * sp.x / SPEEDS[1].x * (s.mini ? MINISPIN : 1); s.rot = n + s.spin; }
    }
    else if (BALLSPIN && s.mode === "ball") {
      // on a 2:1 slope 1.86525 times, not the line's 2.236, and an orb or a flip in the air after it turns by the roll he last had on the ground (Plasma
      // Pulse 38655495 in GD, 3282 to 3447; Inferno #3, 10067, mini). GDLM_ROLLK=0 = 2.236, and the flat roll in the air
      const rise = levelTip(s, py0) ? 0 : Math.abs(ROLLCSL && s.cslXe !== undefined && s.cslRise || s.slopeRise || s.cslRise || 0);
      if (ROLLK && s.grounded) s.rollK = (s.onSlope || s.cslXe !== undefined) && rise ? rise > 1.9 ? 1.86525 : Math.hypot(1, rise) : 1;
      const roll = 2.5 * sp.x / SPEEDS[1].x * (s.mini ? MINISPIN : 1) * (ROLLK ? s.rollK || 1 : 1);
      if (s.grounded) s.spin = s.grav * roll * (!ROLLK && SPINKEEP && s.onSlope && s.slopeRise ? Math.hypot(1, s.slopeRise) : 1);
      else if (PADAIRSPIN && s.act === "spider pad" && s.vy === -s.grav && s.grav === grav0 && m === "ball") s.spin = -s.grav * roll * rollAir(s);
      else if (ballBy === s) { const was = s.spin; { const k = flatK(s, s.act === "tap", s.grav !== grav0); s.spin = ballPad ? s.grav * roll / (PADFLAT && s.rollK || 1) : -s.grav * roll / k * rollAir(s); if (PADFLAT && ballPad || ROLLFLAT && !ballPad && k !== 1) s.rollK = 1; } if (ROLLHELD && !ballPad && !press && was && (m === "ball" || s.grav !== grav0)) s.rot += s.spin - was; }
      else if (m !== "ball") s.spin = s.wasG ? s.grav * roll : 0;
      else if (PUSHROLL && pushS === s && pushT === s.tick) s.spin = s.grav * roll;
      else if (SPEEDROLL && spdS === s && spdT === s.tick) speedRoll(s);
      else if (HEADROLL && s.vy === 0 && (s.wasG || Math.abs(s.y - py0) > 0.05 || ROLLLEVEL && Math.abs(s.rollVy) > 0.3) && !s.onSlope && s.cslXe === undefined && !s.act.includes("orb")) { s.rollK = 1; s.spin = s.grav * 2.5 * sp.x / SPEEDS[1].x * (s.mini ? MINISPIN : 1); }
      else if (s.grav !== grav0) { const k = flatK(s, s.wasG, true); s.spin = -s.grav * roll / k * rollAir(s); if (ROLLFLAT && k !== 1) s.rollK = 1; }
      else if (ROLLSIZE && s.mini0 !== undefined && !s.mini0 !== !s.mini && s.spin * s.grav > 0) s.spin = s.grav * roll;
      if (!reset) s.rot += s.spin || 0;
    }
    else if (ENTRYROT && s.mode !== m && LEVELIN[s.mode]) s.rot = 0;
    else if (DASHTURN && s.mode === "cube" && (s.dashing || s.dashTurn !== undefined)) {
      if (s.dashing) { s.rot = s.dashDeg || 0; s.dashTurn = dashOn(s); }
      else { s.rot = DASHFRAME ? dashOn(s) : s.dashTurn; s.dashTurn = undefined; }
      s.spin = undefined;
    }
    else if (LEAN && (s.mode === "robot" || s.mode === "spider")) {
      const on = s.grounded || s.onSlope, A = on && s.onSlope && s.slopeRise ? -s.grav * Math.atan(s.slopeRise) * 180 / Math.PI : 0;
      s.rot += (A - s.rot) * (on ? (A ? EASESLOPE : EASE)[s.sp] : 0.021878 * LEANF[s.sp]); if (!A && Math.abs(s.rot) < 0.001) s.rot = 0; s.spin = undefined;
    }
    else if (CARRYTURN && s.udC === 1 - s.tick && s.udC < 0 && s.mode === "cube" && !s.act) s.spin = undefined;   // the tick after a block has caught it: no turn
    else if (s.grounded || s.dashing || (EDGESPIN && s.wasG && !s.act && s.mode === "cube" && m === "cube" && s.grav === grav0 && Math.abs(s.vy) < 0.5)) {
      const A = SLOPETURN && s.mode === "cube" && (s.onSlope || CEILTURN && s.grav === -1 && s.grounded && s.cslXe !== undefined) && s.slopeRise ? -s.grav * Math.atan(s.slopeRise) * 180 / Math.PI : 0, r = LANDINT && !A ? Math.trunc(s.rot) : s.rot - A, wrap = LANDINT && s.mode === "cube" && !A ? 720 * Math.round(s.rot / 720) : 0, q = Math.round(r / 90 - Math.sign(r) * 1e-6) * 90 + A - wrap, share = LANDEASE === null ? (A ? EASESLOPE[s.sp] : EASE[s.sp]) : LANDEASE;
      s.rot -= wrap;
      s.rot = !share || Math.abs(q - s.rot) < 0.05 ? q : s.rot + (q - s.rot) * share; s.spin = undefined;
    }
    else if (CARRYTURN && AIRSPIN && s.mode === "cube" && m === "cube" && Math.abs(s.udC) === s.tick && carryRise && !s.act) { const A = Math.atan(carryRise) * 180 / Math.PI, r = s.rot - A; s.rot -= (r - Math.round(r / 90) * 90) * EASESLOPE[s.sp]; s.spin = undefined; }
    else if (standsStill(s, m, grav0)) { }
    else if (AIRSPIN && s.mode === "cube") {
      const step = spinOf(JUMPPORTAL && jumpS === s && s.mini0 !== undefined ? { ...s, mini: s.mini0 } : s), late = !ORBSPIN && orbSpin === s;
      if (!SPINKEEP && s.spin) s.spin = Math.sign(s.spin) * step;
      if (late) s.rot += orbSpin0 || 0;
      if (m !== "cube" && m !== "ball" && cubeBy === s) s.spin = cubeSpin;
      else if (s.spin === undefined || m !== "cube") s.spin = s.grav * step * (SPINKEEP && !late && (!s.act || (SPINPORTAL && !(JUMPPORTAL && jumpS === s) && / portal$/.test(s.act))) && m === "cube" && s.vy * s.grav > 1 || offS === s && offT === s.tick ? -0.5 : 1);
      if (!late && !(reset && m === "ball") && !(WALKCUBE && (m === "robot" || m === "spider") && / portal$/.test(s.act))) s.rot += s.spin;
      if (ORBSPIN && orbSpin === s && !orbFresh && orbSpin0) s.rot += s.spin - orbSpin0;
    }
    else if (!(ENTRYROT && LEVELIN[s.mode])) s.rot += s.grav * 180 * C.DTS / (2 * sp.yStart * MF(s) / sp.g); // half a turn per flat jump (mini: 0.8 of the time)
  }
  function coinsMissed(w, s) {
    // a coin route (w.needCoins, set by the caller): in the unturned frame, a coin passed without it is a dead end
    // (gdsolver's rule; not judged in turned frames, where travel may come back to it)
    if (!s.dead && (w.base || w).needCoins && !s.hd) for (const c of coinList(w)) if (!((s.coins || 0) & (1 << c.k)) && s.x - 15 > c.x1 + 30) { s.dead = true; s.why = "missed coin " + (c.k + 1); s.killer = c.o; break; }
    // coin gates (tools/coinseed.js; w.coinGates set by the caller): a coin seeded at itself names the mode and band it is taken
    // in, so the portal that sets them; passing that portal in another mode or band, before the coin is taken, is a dead end there (judged in the 30 units
    // just past it: what comes after is the route's own business)
    // (Stereo Madness 3rd coin: the ship portal hidden in the roof at x 24045, 8 s before the coin)
    if (!s.dead && (w.base || w).coinGates && !s.hd) for (const g of (w.base || w).coinGates) if (!((s.coins || 0) & (1 << g.k)) && s.x - 15 > g.x + 30 && s.x - 15 <= g.x + 60 && s.x < g.cx && !(s.mode === g.mode && (g.floorY == null || s.floorY === g.floorY))) { s.dead = true; s.why = "missed coin gate " + (g.k + 1); break; }
  }
  // AN UPSIDE-DOWN SHIP OR UFO ON A FLOOR SLOPE: the mirror of the upright one under a ceiling slope (shipGd in stepOne): 15 / cos(angle) over the
  // line, its speed into the slope gone (3 of 3 in GD, 2026-12-25: 4259126 P2 tick 27083, a falling 2:1 slope met at -3.18: vy 0, off it a tick
  // later; 34447420 tick 5038 and 44063088 tick 9717, turned over on a steep rising one: carried up it, held level with its top for a tick, thrown
  // off at 3.919). Before, it flew through the slope. A mini one is unmeasured but for its death on a rising 45-degree one (FLIPHEAD).
  // GDLM_FLIPSHIP=0 = the old pass. Returns 2 = on it this tick, 1 = done with it, 0 = not on it
  const FLIPSHIP = ENV.GDLM_FLIPSHIP !== "0";
  // a cube that rides a slope down onto the ground goes on down the slope's line, below the ground, until its foot point is (its half - the foot
  // offset) past the slope's end (11.46 on a 2:1 slope), then stands on the ground with the slope's speed for one tick. Two plays, both 2:1:
  // 39853981 at 0.5x (ticks 490-498, down to 11.215) and 25886024 at 1x (1990-1996, down to 11.255), 2026-12-25. Other angles by the same
  // offset, mini cubes and other modes UNMEASURED (mini and other modes keep the old way). GDLM_SLOPEGROUND=0 = the ground stops him at once
  const SLOPEGROUND = ENV.GDLM_SLOPEGROUND !== "0";
  // an H block (1859) at the ground makes it safe for the head of an upside-down cube, as it does a block's underside: Swaggy (152702190) has
  // rows of them under the ground (y -15) where one lands at vy -2.76 and -2.97 (ticks 1289 and 1460), stands there and goes on.
  // The robot by the same rule is UNMEASURED. GDLM_HGROUND=0 = it dies there too
  const GROUNDSNAP = ENV.GDLM_GROUNDSNAP || "1";
  // the solids GD meets after the one a cube has just landed on (bySec) are met at the place the jump snap moved it to, and it no longer falls: under an H block (1859) a block its head is in pushes
  // it off, and the next one on its feet's side may catch it on the same tick, with a snap of its own (Power #1 91791295 in GD, 2026-12-29: player 2 upside down in a corridor of half-unit steps,
  // 7215, 7229, 7262, 7276; no landing, no push: 7199, 7245, 7293). GDLM_HEADLATE=0 = only the landing
  const HEADLATE = ENV.GDLM_HEADLATE !== "0";
  function headLate(w, s, body, h, from) {
    if (!HEADLATE || !s.grounded || s.vy !== 0) return; let pushed = false;
    for (const b of body.filter(b => b.kind === "solid" && !b.oneway && !b.dyn && bySec(from, b) < 0).sort(bySec)) { if (!(s.x + h > b.x0 && s.x - h < b.x1)) continue;
      const d = s.grav === 1 ? s.y + h - b.y0 : b.y1 - (s.y - h), over = s.grav === 1 ? b.y1 - (s.y - h) : s.y + h - b.y0;
      if (d > 0 && d <= HDEEP && (s.grav === 1 ? s.y < b.y0 : s.y > b.y1)) { s.y = s.grav === 1 ? b.y0 - h : b.y1 + h; s.grounded = false; pushed = true; applySnap(w, s, b); }
      else if (pushed && over > 0 && over <= LAND) { s.y = s.grav === 1 ? b.y1 + h : b.y0 - h; s.grounded = true; standOn(s, b); applySnap(w, s, b); } }
  }
  // the upside-down coyote (stepOne) holds for the spider too: off a ledge a press still teleports it until it falls faster than 2g (Power #1 91791295 in GD, 2026-12-29, 8248: 9 ticks off, vy 1.161).
  // GDLM_SPIDERCOYOTE=0 = only on the ground
  const SPIDERCOYOTE = ENV.GDLM_SPIDERCOYOTE !== "0";
  function spiderGo(m, s, inp, orbNow) {
    return m === "spider" && (s.grounded || SPIDERCOYOTE && s.og && inp.press && !(PADTHROW && s.vy * s.grav > 0) && !(ORB_WINS && orbNow)) && (s.ring || spiderHeld(s, inp)) && (inp.held || ENV.GDLM_SPIDERKEEP === "1");
  }
  const HGROUND = ENV.GDLM_HGROUND !== "0", headSafe = (s, objs) => s.hArm > 0 || objs.some(b => b.kind === "modifier" && b.d.mod === "headSafe" && touching(s, b));
  // the ground, a player whose feet are at or under it (called by stepOne)
  function ground(s, m, h, objs, sp, wasSlope) {
    // A flipped ROBOT dies at any speed into the ground: auto beat 2 v3's probe log, tick 3540, a flipped mini robot at vy
    // -1.94 dies on the ground (no object); the cube's soft touch (~-1.7 in GDLM 67) lives. GDLM_FLIP_ROBOT=old = the cut.
    // The cube dies there at any speed too: -1.68 (GDLM 77, station 19) and -2.54 (149027 in GD, 2026-12-26, tick 8121), and no logged play
    // has one that lives; the soft touch in GDLM 67 was read off a video. GDLM_FLIP_SOFT=old = only faster than 4
    if (s.grav === -1 && (m === "cube" || m === "robot") && (s.vy < -FLIP_GROUND_KILL || (m === "robot" && s.vy < 0 && ENV.GDLM_FLIP_ROBOT !== "old") || (h - s.y > 0.7 && ENV.GDLM_FLIP_DEPTH !== "old")) && ENV.GDLM_FLIP_GROUND !== "old" && !(HGROUND && headSafe(s, objs))) { s.dead = true; s.why = "ground, upside down"; s.killer = null; return; }
    if (GROUNDSNAP === "all" || (GROUNDSNAP !== "0" && s.grav === -1)) s.snapI = undefined;
    const b = SLOPEGROUND && wasSlope && m === "cube" && !s.mini && s.grav === 1 && s.slopeRise < 0 && s.act !== "jump" ? objs.find(q => q.i === s.slopeI && q.kind === "slope" && !q.ceil && q.up < 0) : null;
    if (b && Math.abs(b.y0) < 0.5) {
      const line = slopeTop(b, s.x, undefined, h);
      if (line !== null && s.x - h + h * Math.tan(Math.atan(b.rise) / 2) <= b.x1) { s.y = line + h; s.vy = -sp.x * b.rise / 0.9; s.grounded = true; s.onSlope = true; return; }
      s.y = h; s.vy = -sp.x * b.rise; s.grounded = true; return;
    }
    s.y = h; if (s.grav === 1) { s.vy = Math.max(s.vy, 0); s.grounded = s.vy === 0; } else s.vy = Math.max(s.vy, 0);
  }

  // ...and one whose centre is inside the slope's box is pushed out onto it however deep, as an upright player is (SLOPEPUSH): a mini wave turned into a
  // full-size UFO inside a 2:1 slope goes 24 up in one tick, onto its top (91791295 in GD, 2026-12-26, tick 5817, second player). GDLM_FLIPDEEP=0 = 17 at most
  const FIRSTSIZE = ENV.GDLM_FIRSTSIZE !== "0";   // the level's first size portal counts as one too (Sonic Wave 26681070 in GD, 3341: a ship made mini on a ceiling slope is thrown off it); =0 = only from the second on
  const EDGETHROW = ENV.GDLM_EDGETHROW !== "0";   // see flipShip; =0 = no throw then
  const FLIPDEEP = ENV.GDLM_FLIPDEEP !== "0";
  // at the end of one slope while another drawn over it carries the same line on: no throw there (Artificial level 139168426 in GD, 2026-12-29, 11674: 2.690, not 4.082). GDLM_TWINEDGE=0 = thrown
  // a thorn slope an upside-down ship would be set on kills instead, its end past the peak too (GRIEF 149992717 in GD, 2026-12-29, 13771: 1.15 under the peak dead, 0.85 alive the tick before),
  // and one above its feet a unit deep (13872: 1.08 dead, 0.49 the tick before alive, not set on it). GDLM_THORNTIP=0 = set on it
  const THORNTIP = ENV.GDLM_THORNTIP !== "0";
  function thornUp(s, m, b, h, bot) { if (!THORNTIP || m !== "ship" || s.grav !== -1 || !SPIKY.has(b.o.id)) return false; const d = s.y + h - bot; if (d >= 1 && d <= C.SNAP + 2) { s.dead = true; s.why = "slope"; s.killer = b.o; } return true; }
  const TWINEDGE = ENV.GDLM_TWINEDGE !== "0";
  // an upside-down ship flying in over the rising side of a peak of two floor slopes is not lifted by the far one, whose high end its box is in already: the rising one takes it when it comes to
  // its line (Artificial Ascent 27122654 in GD, 2026-12-30, 33099-33104, player 2: 1.6 over a 45-degree line, 5.5 under the peak's level; ours was lifted to the peak four ticks early).
  // VTIP's twin for floor slopes; ONE sighting. GDLM_FARPEAK=0 = lifted at once
  // The UFO too (Treasure #3 116662608 in GD, 2026-12-30, 21244-21248: a mini one on a 1:2 roof, taken by its line a tick later, thrown off at 2.218), but one that rides the near side already and flaps is lifted by the far one (137210453, 7734). ONE sighting each. GDLM_FARPEAKUFO=0 = the ship only
  const FARPEAKUFO = ENV.GDLM_FARPEAKUFO !== "0";
  const FARPEAK = ENV.GDLM_FARPEAK !== "0", farPeak = (s, m, b, objs) => FARPEAK && (m === "ship" || FARPEAKUFO && m === "ufo") && b.up < 0 && s.x < b.x0 && s.cslXe === undefined && objs.some(q => q.kind === "slope" && !q.ceil && q.up > 0 && Math.abs(q.x1 - b.x0) < 0.5 && Math.abs(q.y1 - b.y1) < 0.5);
  // thrown off a floor slope's end, an upside-down ship is left up to a unit under its level, as at any tip (Tidal Wave 86407629 in GD, 2027-01-01, 31241: a pink orb pushes it 0.903 in; ours set back to 0.5). ONE sighting. GDLM_EDGEDEEP=0 = half a unit
  const EDGEDEEP = ENV.GDLM_EDGEDEEP !== "0";
  // ... but when a trigger moves that far one towards him, its high end is a moved roof to him, as a block is (CEILPUSH): set level with it and sent off at 1 at least (Crystal drops 152750722 in GD, 2027-01-02, 2758:
  // a mini UFO 0.75 in, -4.064 -> 1.000; neon 137210453, 8941: a full-size one 5.15 in, -1.515 -> 1.000; both peaks sink towards him by less than 0.01 a tick). GDLM_PEAKPUSH=0 = as a still one
  const PEAKPUSH = ENV.GDLM_PEAKPUSH !== "0";
  const peakPush = (w, s, b, h, m) => { if (!PEAKPUSH || !b.dyn || b.up > 0 || m !== "ufo" && m !== "ship" || s.x >= b.x0 || s.y <= b.y1 || s.y - h < b.y1 - C.FLY_SNAP || s.y - h >= b.y1 || s.vy >= 0 || blockRise(w, s, b) < 0.002) return false;
    s.y = b.y1 + h; s.vy = 1; return true; };
  // an upside-down full-size UFO coming down faster than a floor slope falls away is put on its line from a unit short, as under a climbing ceiling slope (UDUFO): 0.987 short on the tick of a flap, not 1.486 the
  // tick before (Yatagarasu 28220417 in GD, 2027-01-02, 31198, a 45-degree one at 0.5x). Mini and slower ones UNMEASURED. GDLM_UFONEAR=0 = when he touches it
  const UFONEAR = ENV.GDLM_UFONEAR !== "0";
  const ufoNear = (s, m, b, edge, far, sp) => UFONEAR && m === "ufo" && !s.mini && b.up < 0 && !edge && far >= 0 && far <= 1 && -s.vy * C.DTS >= sp.x * C.DT * b.rise;
  // ... and with the button down his head stays on the line over the joint to the next slope of it (the same play, 31202-31204). GDLM_UFOJOINT=0 = he lets go there
  const UFOJOINT = ENV.GDLM_UFOJOINT !== "0";
  const ufoJoint = (s, b, objs) => UFOJOINT && s.cslXe < 0 && objs.some(q => q.kind === "slope" && !q.ceil && q.up < 0 && q.x0 === -s.cslXe && Math.abs(q.rise - b.rise) < 0.01 && Math.abs(q.x1 - b.x0) < 0.5 && Math.abs(q.y0 - b.y1) < 0.5);
  const ufoOver = (s, b, objs, inp, h) => s.mode === "ufo" && inp.held && s.x > b.x0 && s.y - h < b.y1 + 2 && ufoJoint(s, b, objs);   // ... his box need not be in it yet
  function flipShip(w, s, b, h, inp, sp, rideT, objs) {
    if (peakPush(w, s, b, h, s.mode)) return 1;
    const m = s.mode, M = { x0: b.x0, x1: b.x1, y0: -b.y1, y1: -b.y0, rise: b.rise, down: b.up }, bot = slopeBottom(M, s.x, undefined, true, s.mini ? h : undefined);
    if (bot === null && m === "swing" && SWINGTOFOOT && b.up > 0 && b.rise > 1.9 && !s.mini && s.x + h > b.x0 && s.y - h > b.y0 - 12) { const y = b.y0 + (s.x - b.x0) * b.rise + 15 * Math.hypot(1, b.rise); if (s.y < y) { s.y = y; s.vy = s.vy < 0 ? 0 : Math.max(s.vy, 2); s.cslRise = b.rise; s.cslY0 = M.y0; s.cslXe = b.x1; return 2; } }
    if (bot === null) return 0;
    const kk = (s.mini ? h : 15) * Math.tan(Math.atan(b.rise) / 2), edge = b.up > 0 ? s.x + kk > b.x1 : s.x - kk < b.x0, Y = h - s.y;
    if (UDSHIPCARRY && (m === "ship" || FARPEAKUFO && m === "ufo" && !(rideT && s.act === "flap")) && edge && b.up < 0 && s.cslXe > 0 && Math.abs(s.cslXe - b.x0) < 0.5) return 1;   // nor does the slope that falls away from that same end catch him early
    if (edge && farPeak(s, m, b, objs)) return 1;
    if (TWINEDGE && !edge && m === "ship" && b.up > 0 && s.cslXe < b.x1 && s.x > b.x0 && Math.abs(Y - bot) < 0.05) { s.cslEdge = undefined; s.cslRise = b.rise; s.cslY0 = M.y0; s.cslXe = b.x1; return 2; }
    if (edge && s.cslEdge === b.i) {
      if (Y > M.y0 - 1) { const v = launchOff(b.rise, sp, rideT, m); s.vy = SHIPKEEPUD && m === "ship" ? Math.max(s.vy, v) : v; s.y = Math.max(s.y, b.y1 + h - (EDGEDEEP && m === "ship" ? TIP_DEEP : 0.5)); if (UFOOVER && m === "ufo" && v > -C.SHIP_DOWN) s.boost = true; }
      s.cslEdge = undefined; return 1;
    }
    // riding it last tick and over the end of its line already: thrown at once, no tick held level with the end first (Sonic Wave 26681070 in GD, 3274, at 2x: 0.2 over it, 6.618)
    if (EDGETHROW && edge && b.up > 0 && (m === "ship" || m === SWINGFLOOR) && s.cslEdge === undefined && s.cslXe === b.x1 && Y <= bot && Y > bot - 1) { s.vy = Math.max(s.vy, launchOff(b.rise, sp, rideT, m)); if (m === "swing") s.boost = true; s.cslXe = undefined; return 1; }
    if (edge && (s.cslXe === undefined || UNDERIT && m === "ship" && s.cslY0 > 0) && Y <= M.y0 + TIP_DEEP && Y > M.y0) return 1;   // (UNDERIT the other way round: the ceiling slope's end had him, 31227 of the next play, button down: 0.469 into the floor one's tip, let be)
    // ... and over a floor slope that falls away its head stays on the line while the button is down, as the ship's, its own speed kept (8403-8405, 1.046 down a tick)
    if (UDUFO && m === "ufo" && b.up < 0 && !edge && inp.held && (s.cslXe === -b.x0 || ufoJoint(s, b, objs)) && Y <= bot && bot - Y < 2 * sp.x * C.DT * b.rise + 0.5) { s.y = h - bot; s.cslXe = -b.x0; s.cslY0 = M.y0; return 2; }
    if (!(ufoNear(s, m, b, edge, bot - Y, sp) || Y > bot && (Y <= bot + C.SNAP + 2 || (FLIPDEEP && s.x > b.x0 && s.x < b.x1 && s.y < b.y1)) && -s.vy >= (b.up > 0 ? -sp.x * b.rise / 0.9 : 0) - 1e-6)) return 0;
    if (THORNTIP && SPIKY.has(b.o.id)) { s.dead = true; s.why = "slope"; s.killer = b.o; return 1; }
    s.y = h - bot; s.vy = b.up > 0 && (!inp.held || m === "swing") ? Math.max(s.vy, 2) : m === "ufo" || (SHIPKEEPUD && m === "ship") ? Math.max(s.vy, 0) : 0;
    s.cslRise = b.rise; s.cslY0 = M.y0; s.cslXe = b.up > 0 ? b.x1 : -b.x0; s.cslEdge = edge ? b.i : undefined;
    return 2;
  }
  // ...so a pad under the edge of the block a cube lands on throws it from where it had fallen to, and it never lands (Nullspace 146888885 in GD,
  // 2026-12-25, tick 13016: a pink pad 15 under a slab's top, the cube 12 into the slab's side). PADLIFT is the same order.
  // GDLM_PADFIRST=0 = the landing first
  const ROBOTPAD = ENV.GDLM_ROBOTPAD !== "0";   // the robot too: Lava #2 28794068 in GD, 6748 to 6877, six blue pads met while landing. GDLM_ROBOTPAD=0 = on the block first
  // an unarmed wave flies through a one-way or breakable block (143), it neither stands on it nor dies in it (Lava #2 28794068 in GD, 7768 to 7850:
  // 82 ticks through four rows of them). With a D block armed UNMEASURED: as before, it slides. GDLM_WAVE143=0 = it lands on them
  const WAVE143 = ENV.GDLM_WAVE143 !== "0";
  const PADFIRST = ENV.GDLM_PADFIRST !== "0";
  // a cube on the level's own floor stays at it as a pad throws it (onFloor), also when a second pad on the same tick does (Firework 75206202 in GD,
  // tick 1: two yellow pads, 15.000). GDLM_FLOORPAD=0 = a tick's fall lower then
  const FLOORPAD = ENV.GDLM_FLOORPAD !== "0";
  // and from where it was before the landing's jump snap moved it (Lava #4 4243988 in GD, 9406: a yellow pad on the landing block, the snap 2 back).
  // GDLM_PADUNSNAP=0 = only from the snapped place
  const PADUNSNAP = ENV.GDLM_PADUNSNAP !== "0";
  function underPad(s, b, y, x) { const x0 = s.x, y0 = s.y; s.y = y; if (PADUNSNAP) s.x = x; const t = touching(s, b); s.x = x0; s.y = y0; return t; }
  // An upside-down cube on a ceiling slope that climbs away is carried on along the slope's line past its high end until its centre is level with the
  // slope's top; where another slope begins meanwhile it is on whichever puts it lower (GD, 2026-12-25: 44063088 ticks 812-827, a 2:1 slope with
  // nothing after it; 43537990 ticks 6865-6888, a 45-degree slope after a 2:1 one: level at the new slope's foot, two ticks on it, then the old
  // line again up to its top). The tick after that top it is thrown on
  // at 0.9 of its climbing speed, as off a floor slope (43537990 tick 6889: 2.597; the same 0.9 in 15 plays of cube, robot and spider). GDLM_UDEXT=0 = off at the slope's end
  const UDEXT = ENV.GDLM_UDEXT !== "0";
  // the ball too (Force #3 110772842 in GD, 2026-12-29, 9757-9773: a 1:2 slope at 3x speed, 30 past its end, level with its top at 9772, then 3.900). GDLM_UDBALLEXT=0 = off at the end
  const UDBALLEXT = ENV.GDLM_UDBALLEXT !== "0", udExt = m => m === "cube" || UDBALLEXT && m === "ball";
  const udLine = (b, x) => b.y0 + (x - b.x0) * b.rise - 15 * Math.hypot(1, b.rise);
  const udPast = s => s.x - 15 * Math.tan(Math.atan(s.udS.rise) / 2) >= s.udS.x1 && udLine(s.udS, s.x) <= s.udS.y1 + s.udS.rise * 5;
  function udCarry(s, m) { if (udExt(m) && !s.act && udPast(s)) s.y = Math.min(udLine(s.udS, s.x), s.udS.y1); }
  // the corner of the next climbing slope, met while he is carried on past the last: it stops him under it, no more
  function udNext(s, b, h) {
    if (!(b.down < 0 && b.x0 > s.udS.x0 + 0.5 && udPast(s))) return false;
    if (s.y + h > b.y0) { s.y = b.y0 - h; s.vy = 0; s.grounded = true; }
    return true;
  }
  // an upside-down cube sliding down a ceiling slope into a steeper one is on whichever line is lower as soon as its box touches both, the
  // steeper line drawn on past its high end (28794068 in GD, 2026-12-25, ticks 1167-1169, a 2:1 slope into a 45-degree one: 137.514,
  // 136.467, 135.421 = the 45-degree line; not yet on 1166, where it was the higher of the two). GDLM_UDSTEEP=0 = once its foot point is past the end
  const UDSTEEP = ENV.GDLM_UDSTEEP !== "0";
  function nextSteeper(s, b, h, ud, was) {
    if (!(UDSTEEP && ud && was && !s.mini && b.down > 0 && s.x + h > b.x0 && s.y + h > b.y0)) return false;
    const line = b.y1 - (s.x - b.x0) * b.rise - h * Math.hypot(1, b.rise);
    if (s.y <= line) return false;
    s.y = line; s.vy = 0; s.grounded = s.onSlope = true; s.slopeRise = b.rise; return true;
  }
  // within 2 units under a climbing ceiling slope's foot: near enough to be taken by it
  // (the robot too: lost in a dream 146197533 in GD, 2026-12-29, 4428: it walks on over the joint of two 1:2 ones, the next .43 over its box. Mini UNMEASURED. GDLM_CLIMBROBOT=0 = it falls off)
  const CLIMBROBOT = ENV.GDLM_CLIMBROBOT !== "0";
  // (reach, below) far: how far the line is from his head, step: how far the line climbs in the tick. An upright UFO slower than the line climbs reaches for it from
  // under a unit off, the mirror of a falling cube over a falling floor slope (SLOPENEAR): Crimson Planet 45866767 in GD, 2026-12-28, 6480, a mini one flapping .96 under a 2:1 line is on it with
  // vy 0 and falls from there, 2.2 under it is not; one faster than the line is not, .74 and .09 under (38427291, 5996 and 5998). GDLM_UFOREACH=0 = it flies on
  const UFOREACH = ENV.GDLM_UFOREACH !== "0";
  // a mini spider that stands under a block beside a climbing ceiling slope, its box over the slope's low end, is not taken down by it from 16.5 deep: it stays and dies against it
  // (Thinking Space II 119544028 in GD, 2026-12-29, 5957 to 5961). The cut, a mini's share of 17, is a guess. GDLM_TIPREACH=0 = from 17 deep, as on the slope itself
  const TIPREACH = ENV.GDLM_TIPREACH !== "0", tipReach = (s, m, b, was) => TIPREACH && m === "spider" && s.mini && !was && b.down < 0 && s.x < b.x0 ? 10 : C.SNAP + 2;
  // dual portals stacked at one place: the first met sets the band, one met on the same tick after it does not (Demon #3 27786218 in GD, 2026-12-29, 8571: at 420 and 450, a wave held
  // under 570, 8640). GDLM_DUALKEEP=0 = the last one
  const DUALKEEP = ENV.GDLM_DUALKEEP !== "0";
  const SHIPREACH = ENV.GDLM_SHIPREACH !== "0";
  // an upside-down player at a floor slope (from the step below, kept apart for V8's sake): true = this slope is done with
  function flipHead(s, b, h, m, sp, objs, px0, py0) {
    const hh = m === "ship" && !(s.mini && MINISHIPFOOT) ? 15 : h, k = hh * Math.tan(Math.atan(b.rise) / 2), px = b.up > 0 ? s.x + k : s.x - k;
    const lim = px > b.x0 && px < b.x1 && s.vy * 0.9 < sp.x * b.rise * b.up ? slopeTop(b, s.x, undefined, hh) : null;
    // only a player who CAME to the line dies: one who stood on the slope and flipped off it (a ball's tap on a rising slope) starts on it or
    // inside it, and its tap is slower than the slope climbs (Hexagon Force in GD, log 1797080856014 tick 4369: 3.7 against 4.4, alive)
    const was = lim !== null && py0 - hh < lim - (s.x - px0) * b.rise * b.up + 0.05;
    if (lim !== null && !was && s.y - hh < lim) { s.dead = true; s.why = "slope"; s.killer = b.o; return true; }
    if (TAPSTAY && slopeCarried(m) && lim !== null && was && (s.vy > 0 || CRUSH && s.carT >= s.tick - 1) && s.y - h < lim) { s.y = lim + h; s.carT = s.tick; crushed(s, objs); return true; }
    if (HEADPUSH && m === "ball") headPush(s, b, h, sp);
    return false;
  }
  // an upside-down UFO by the ball's rules under a ceiling slope that climbs away: put on it from a unit short, and kept on it (Power #5 76421638 in GD, 2026-12-29,
  // 7408-7981: 0.46 and 0.86 short of a 1:2 line at 0.5x, not 1.12; then 0.523 up a tick with vy 0;
  // not by one slower than the slope, 7888: 0.02 short, still falling 40 ticks on). Level with the low end ahead of it it is held until its middle is over the end, no launch (7871-7884), and its
  // flap off such a slope is 8, the top speed, as off a rising floor (7422). GDLM_UDUFO=0 = it falls after the slope
  const UDUFO = ENV.GDLM_UDUFO !== "0";
  // a ball slower than the slope climbs is not put on it either: from rest 1.4 under a 45-degree line it falls after it (Cursed #3 69487890 in GD, 2026-12-30, 10929-10975). GDLM_BALLSLOWREACH=0 = put on it
  const BALLSLOWREACH = ENV.GDLM_BALLSLOWREACH !== "0";
  function reaches(m, s, udGd, udRide, shipGd, far, step) {
    if (SHIPREACH && m === "ship" && shipGd && s.vy > 0 && far >= 0 && far <= 1) return true;
    if (!(s.vy > 0) || far < 0 || far > (UDUFO && m === "ufo" && udRide ? 1 : step) || (UDUFO && m === "ufo" || BALLSLOWREACH && m === "ball") && udRide && s.vy * C.DTS < step) return false;
    return UFOREACH && shipGd && m === "ufo" && far <= 1 && s.vy * C.DTS < step || UDREACH && (udGd || udRide && (BALLREACH && m === "ball" || UDUFO && m === "ufo")) && (!s.mini || MINIREACH && udGd);
  }
  const farUnder = (w, s, b, m, h) => !touching(s, b) && !(UDUFOFLAP && m === "ufo" && s.grav === -1 && b.down > 0 && s.cslEdge === b.i && s.vy < 0) && !nearClimb(s, b, m, h) && !(s.grav === -1 && FLY[m] && endRise(w, s, b, b.y0 - s.y - h));
  // a rider of a ceiling slope that stays on it this tick though his box is not in it (stepOne; out here for its size)
  const sticksTo = (w, s, b, m, h, bot, edge, sp, inp, spGd, shipGd, udGd, udRide) => edge ? udRide && FLY[m] && endRise(w, s, b, bot - s.y - h)
    : CEILSTICK && (spGd || (SHIPSTICK && shipGd && m === "ship" && (inp.held || s.x > b.x1)) || (UDSTICK && udGd) || (udRide && (BALLREACH && m === "ball" || UDUFO && m === "ufo"))) && b.down < 0 && s.vy >= 0 && s.y + h <= bot && bot - s.y - h <= sp.x * b.rise + 1.5;
  // a mini cube riding up under a climbing ceiling slope goes on to the next one in the same line, though his box is not in it yet (Artificial Ascent 27122654 in GD, 2026-12-30, 31701: two
  // 1:2 slopes at 1x, his head 0.4 under the joint; the sim let him fall after it and caught him again and again). ONE sighting. GDLM_MINIJOINT=0 = let go there
  const MINIJOINT = ENV.GDLM_MINIJOINT !== "0";
  // ... and the flat underside of a floor slope he has passed the end of does not hold him down there (31702)
  const joinUp = (s, b, m) => MINIJOINT && s.mini && m === "cube" && s.cslXe < 0 && b.x1 <= s.x;
  function nearClimb(s, b, m, h) {
    if (MINIJOINT && s.mini && m === "cube" && s.grav === -1 && s.cslXe !== undefined && s.cslRise === b.rise && b.down < 0 && -s.cslXe < b.x0 - 0.5 && s.x > b.x0 && s.x - h < b.x0 && s.y + h > b.y0 - 2 && s.y + h <= b.y0) return true;
    return CEILSTICK && (m === "spider" || (UDEXT && m === "cube" || CLIMBROBOT && m === "robot" || UDUFO && m === "ufo") && !s.mini) && s.grav === -1 && s.cslXe !== undefined && b.down < 0 && s.x + h > b.x0 && s.x - h < b.x1 && s.y + h > b.y0 - 2 && s.y + h <= b.y0;
  }
  function udMark(s, b) { if (b.down > 0) s.udS = undefined; else if (!s.udS || (b.x0 < s.udS.x0 ? udLine(b, s.x) < udLine(s.udS, s.x) - 0.01 : Math.abs(udLine(b, s.x) - udLine(s.udS, s.x)) < 0.01)) {   // slopes in one line: the later one
      s.udS = b; s.udX = s.x; } }
  function udExtend(s, m) {
    const b = s.udS, L = udLine(b, s.x);
    if (!udExt(m) || s.mode !== m || s.grav !== -1 || s.mini || s.dead || s.act || s.x < b.x0 || Math.min(L, b.y1) > s.y + 2.5 * (s.x - s.udX) * b.rise + 1) { s.udS = undefined; return false; }
    if (s.grounded && s.y < Math.min(L, b.y1) - 0.01) { s.udX = s.x; return false; }   // a block or another slope holds it lower
    if (L > b.y1) { s.udS = undefined; s.udL = b.rise; }   // its centre level with the top: held there a tick, then free (43537990 ticks 6842 and 6888)
    s.udX = s.x; s.y = Math.min(L, b.y1); s.vy = 0; s.grounded = true; s.cslRise = b.rise; if (s.cslXe === undefined) { s.cslXe = -b.x0; s.cslY0 = b.y0; } return true;
  }
  // a ship held up against a ceiling slope that climbs away goes on along its line past the high end too, while the button is down (Yatagarasu 28220417 in GD, 2026-12-26, ticks 145-152,
  // a 1:2 slope at 1x; he let go 16 past the end). How far it would go is UNMEASURED: to the slope's top, as the cube. Upside down and mini left alone. ONE sighting. GDLM_SHIPEXT=0 = off at the end
  const SHIPEXT = ENV.GDLM_SHIPEXT !== "0";
  function shipExtend(s, m, px0) {
    const b = s.shS, L = udLine(b, s.x);
    if (m !== "ship" || s.mode !== m || s.grav !== 1 || s.mini || s.dead || s.act || L > b.y1 || s.x < b.x0) { s.shS = undefined; return false; }
    if (s.x - 15 * Math.tan(Math.atan(b.rise) / 2) < b.x1) return false;
    if (s.vy < 0 || L - s.y > (s.x - px0) * b.rise + 0.7 || s.y > L + 0.7) { s.shS = undefined; return false; }
    s.y = L; s.vy = 0; if (s.cslXe === undefined) { s.cslXe = -b.x0; s.cslY0 = b.y0; } return true;
  }
  // the same upright: a cube going down a falling floor slope whose foot hangs in the air goes on down its line past the foot until its middle is level with it, is held there a tick, then
  // falls on at 0.9 of its speed on the slope (Abyss of Darkness 49896559 in GD, 2026-12-28, ticks 9953-9977: 34 past the end of a 1:2 slope, -2.597). A block or another slope there holds
  // him as always. Mini and other modes left alone. ONE sighting, the mirror of UDEXT's three. GDLM_DNEXT=0 = level with the foot until his box is off it
  const DNEXT = ENV.GDLM_DNEXT !== "0";
  // a UFO too, and down a slope that moves (its line goes with it), past the thin lines set in the slope's low edge (Force #3 110772842 in GD, 2026-12-30, 17061-17076: 36 past the end of a
  // 1:2 slope at 4x, held a tick, -4.8). ONE sighting. GDLM_DNUFO=0 = the cube only
  const DNUFO = ENV.GDLM_DNUFO !== "0", dnMode = m => m === "cube" || DNUFO && m === "ufo";
  // ... and a mini UFO, with its own half (Thinking Space II 119544028 in GD, 2026-12-30, 10837-10841: on down a 2:1 line past the slope's end to a block, -15.6 there, 0.9 of the slope's speed). ONE sighting; a mini cube is
  // left alone. GDLM_DNMINI=0 = level with the foot
  const DNMINI = ENV.GDLM_DNMINI !== "0", dnSize = (s, m) => !s.mini || DNMINI && DNUFO && m === "ufo", dnH = s => s.mini ? 9 : 15;
  const dnLines = (s, b) => DNUFO && s.dnS && s.grav === 1 && dnSize(s, s.mode) && b.x0 >= s.dnS.x0 - 0.5 && b.x1 <= s.dnS.x1 + 0.5 && b.y1 <= s.dnS.y0 + 2;
  const dnLine = (b, x, h) => b.y1 - (x - b.x0) * b.rise + h * Math.hypot(1, b.rise);
  const dnPast = s => s.x - dnH(s) * Math.tan(Math.atan(s.dnS.rise) / 2) >= s.dnS.x1 && dnLine(s.dnS, s.x, dnH(s)) >= s.dnS.y0 - s.dnS.rise * 5;
  const dnCarry = (s, m) => { if (dnMode(m) && !s.act && dnPast(s)) s.y = Math.max(dnLine(s.dnS, s.x, dnH(s)), s.dnS.y0) - 1e-5; };   // (a hair under it: the next slope of the same line takes him)
  const dnMark = (s, b) => { if (b.up > 0) s.dnS = undefined; else if (!s.dnS || s.dnS === b || dnLine(b, s.x, dnH(s)) > dnLine(s.dnS, s.x, dnH(s)) - 0.01) { s.dnS = b; s.dnX = s.x; } };
  // ... one a portal makes a spider on that line is set level with the slope's foot the tick after, held there, then falls on at 0.9 of the slope's speed, as at the line's end (Plasma Pulse Finale 38655495 in GD,
  // 2027-01-02, 4165-4167: 316.127, 314.500 at 0, then -2.597; ours fell free from 316.1). ONE sighting; the robot and the other modes UNMEASURED. GDLM_DNSPIDER=0 = he falls free
  const DNSPIDER = ENV.GDLM_DNSPIDER !== "0";
  function dnExtend(s, m, sp) {
    const b = s.dnS, L = dnLine(b, s.x, dnH(s));
    if (DNSPIDER && s.mode === "spider" && !s.mini && s.grav === 1 && !s.dead) { if (m === "cube" && dnPast(s)) { s.dnM = s.tick; return; }
      s.dnS = undefined; if (s.dnM === s.tick - 1 && !s.act && s.y >= b.y0 - 1 && !s.grounded) { s.y = b.y0; s.vy = 0; s.grounded = true; s.bpT = s.tick; s.bpV = -q3(sp.x * b.rise); } return; }
    if (!dnMode(m) || s.mode !== m || s.grav !== 1 || !dnSize(s, m) || s.dead || s.act || s.x < b.x0 || Math.max(L, b.y0) < s.y - 2.5 * (s.x - s.dnX) * b.rise - 1) { s.dnS = undefined; return; }
    if (s.grounded && s.y > Math.max(L, b.y0) + 0.01 || !dnPast(s)) { s.dnX = s.x; return; }
    if (L < b.y0) { s.dnS = undefined; s.bpT = s.tick; s.bpV = -q3(sp.x * b.rise); }
    s.dnX = s.x; s.y = Math.max(L, b.y0); s.vy = 0; s.grounded = true;
  }
  // ... not where a flatter falling slope goes on from the foot: from where its line is the higher one he is on that (Crystal #5 36792656 in GD, 2026-12-30, 20656: 1:1 into 1:2, he follows
  // the 1:2 line from 10 past the joint; the sim went on down the steep line into it). ONE sighting. GDLM_DNFLAT=0 = down the steep line
  const DNFLAT = ENV.GDLM_DNFLAT !== "0";
  function dnFlat(s, m, objs) {
    const d = s.dnS; if (!DNFLAT || !dnMode(m) || s.act || !dnPast(s)) return false;
    const q = objs.find(o => o.kind === "slope" && !o.ceil && o.up < 0 && o.rise < d.rise && Math.abs(o.x0 - d.x1) < 0.5 && Math.abs(o.y1 - d.y0) < 0.5);
    if (!q || dnLine(q, s.x, dnH(s)) <= dnLine(d, s.x, dnH(s))) return false;
    s.dnS = undefined; s.y = dnLine(q, s.x, dnH(s)) - 0.001; s.vy = -q3(SPEEDS[s.sp].x * q.rise) - 1; return true;
  }
  const lineCarry = (s, m, objs) => { if (s.udS) udCarry(s, m); if (s.dnS) { if (DNUFO && s.dnS.dyn) s.dnS = objs.find(q => q.i === s.dnS.i) || s.dnS; if (!dnFlat(s, m, objs)) dnCarry(s, m); } };
  function lineOn(s, m, sp, inp, px0) {
    let ceil = !!s.udS && udExtend(s, m); if (s.dnS) dnExtend(s, m, sp);
    if (s.shS) { if (!inp.held) s.shS = undefined; else if (shipExtend(s, m, px0)) ceil = true; }
    return ceil; }
  const dnSkip = (s, b) => (s.dnS === b || s.dnS.x1 === b.x1 && b.up < 0) && dnPast(s);
  // a force block is touched where the tick's move took him, before a block pushes him back out (Artificial level 139168426 in GD, 2026-12-29: a spider's head 1.0 into one at 10012, stopped
  // by a tile at its edge, falls 0.675 faster on the next tick; at 9992 the head had come 0.11 short of it: no push). GDLM_FORCEMOVED=0 = only where he ends up
  const FORCEMOVED = ENV.GDLM_FORCEMOVED !== "0";
  function modMet(s, b, yMoved) {
    if (modTouch(s, b)) return true;
    if (!FORCEMOVED || b.d.mod !== "force" || b.d.round || s.y === yMoved) return false;
    const y = s.y; s.y = yMoved; const r = modTouch(s, b); s.y = y; return r; }
  function modHit(w, s, b) {
    if (b.d.mod === "stopDash") { if (s.dashing) { s.dashing = false; if (!MODOBB || !/ pad$/.test(s.act)) s.vy = 0; s.buffered = false; if (HOLD_DEAD) s.hDead = true; } }
    else if (b.d.mod === "force") { if (!forceOld(s, b)) forceBlock(w, s, b); }
    else if (b.d.mod === "flipHead") s.fhArm = 2; else if (b.d.mod === "noAutoJump") s.najArm = 2; else if (b.d.mod === "waveSafe") s.dArm = 2; else if (b.d.mod === "headSafe") s.hArm = 2; }
  // the parts of a tick kept out of stepOne: V8 stops optimizing a function past 61440 bytes of bytecode (tests/fast_states.js)
  // a ship pushed along by a band's floor that still slides in stops falling the moment the button goes down, and flies off from there (Clubslide 104679338 in GD, 7685-7688: -7.452, 0, 0.127;
  // one sighting, from the floor). GDLM_SLIDEPRESS=0 = it keeps its fall till the floor stands
  const SLIDEPRESS = ENV.GDLM_SLIDEPRESS !== "0", slidePress = (s, m) => { if (SLIDEPRESS && m === "ship" && s.grav === 1 && s.vy < 0) s.vy = 0; };
  // a player a teleport put outside the band is out of it for one tick: on the second its edge holds him again, set to it at once and stopped if he moves out (Tartarus 59075347 in GD, 2026-12-31, three
  // balls of a dual under a roof at 450: 450.30 falling, 452.78 and 451.70 rising, then 435.00). As on the ground (TPGROUND). GDLM_TPTWO=0 = once all of him is inside
  const TPTWO = ENV.GDLM_TPTWO !== "0";
  // a ball stopped by its band's edge head first counts as on the ground that tick and the next: a press turns it there as a tap does (Tartarus 59075347 in GD, 2026-12-31, 9098-9100, a dual's ball:
  // 285.00, 0.129 away, then -3.186 to the edge). The flag alone in four more levels, off again on the third tick with ordinary gravity (84330334, 11362; 139168426, 12931); upside down in a level with GD's
  // old gravity bug it stays on longer (69487890, 10929), left out. Not at the
  // level's own ground: the flag stays down there and the press does nothing (23262780, 9005-9006, a dual's upside-down mini ball). GDLM_HEADEDGE=0 = in the air
  // a ball a slope's end has just thrown off its surface is in the air for the press of that very tick: not a tap (Abyss of Darkness 49896559 in GD, 2026-12-31, 21764: upside down, -2.417 off a
  // ceiling slope, the flag down with it). ONE sighting. GDLM_THROWN=0 = taps as off a ledge
  const THROWN = ENV.GDLM_THROWN !== "0", thrown = s => THROWN && -s.vy * s.grav < 0;
  const HEADEDGE = ENV.GDLM_HEADEDGE !== "0", headEdge = (s, v) => { if (HEADEDGE && s.mode === "ball" && v * s.grav > 0) s.heT = s.tick; }, headTap = s => HEADEDGE && s.ring && s.heT >= s.tick - 3;
  // a band's floor or roof that a zoom or a camera offset moves on that tick holds a player where it is but does not stop him: he keeps falling faster under it, till it stands (110679874, 2015-2019, a ball under a
  // roof: 11.481, 11.610 ... 11.997; our GDLM 44 hellgate gameplay full, 3280-3363, a UFO on a floor going up and down: to its top speed, -6.4). As BANDSLIDE. GDLM_EDGEKEEP=0 = stopped
  const EDGEKEEP = ENV.GDLM_EDGEKEEP !== "0", edgeMoves = (s, e) => EDGEKEEP && (s.obM & e) > 0;
  function bandEdges(w, s, h, m, grew, held) {
    // the band's floor and roof (in dual every mode has them: lib/dual.js) are safe to slide on (the wave's centre stays 10 off them)
    const k = m === "wave" ? (s.mini ? 6 : C.WAVE_CLAMP) : h;
    // a player that grew (mini -> normal) into the band's edge is pushed out and stops dead: the auto lab's v10 probe log,
    // a flipped mini UFO 9.3 over the floor takes a normal size portal and the game has vy 0.000 there, rising from rest
    // (the sim kept its 0.591 away from the floor). GDLM_GROW_STOP=old = only speed into the edge is stopped.
    if (s.tpOut && (s.y - k >= s.floorY && s.y + k <= s.ceilY || TPTWO && s.tpAt < s.tick - 1 || TPGROUND && s.floorY === 0 && s.y - k < 0 && s.tpAt < s.tick - 1)) s.tpOut = false;
    const slide = bandGap(w, s), y0 = s.y;
    if (s.tpOut) ; else if (slide > 0) { if (s.y - k < s.floorY - slide) s.y = s.floorY - slide + k; else if (s.y + k > s.ceilY + slide) s.y = s.ceilY + slide - k; if (held && s.y !== y0) slidePress(s, m); }
    else if (GROUNDEDGE && (held || s.hDead) && m === "ship" && s.grav === 1 && s.floorY === 0 && edgeMoves(s, 1) && s.y - k <= 0) { s.y = k + 1; s.vy = 0; s.grounded = false; }
    else if (s.y - k <= s.floorY) { s.y = s.floorY + k; if (s.vy < 0 && s.floorY > 0) headEdge(s, s.vy); if (grew || s.vy < 0 && !edgeMoves(s, 1)) s.vy = 0; s.grounded = s.grav === 1; }
    if (!s.tpOut && !(slide > 0) && s.y + k >= s.ceilY) { s.y = s.ceilY - k; if (s.vy > 0) headEdge(s, s.vy); if (grew || s.vy > 0 && !edgeMoves(s, 2)) s.vy = 0; s.grounded = s.grav === -1; }
  }
  // ...but only while it goes no faster than 1.25 a tick (5 a frame): a block that drops quicker leaves him in the air, falling from rest (two plays in GD,
  // 2026-12-26: 152602754, a spider on a block sinking faster and faster, still with it at 1.247 on tick 7967, left behind at 1.343 on 7968; 151247337,
  // tick 453, a cube left by a drop of 2.26). MEASURED between 1.247 and 1.343. GDLM_CARRYMAX=0 = at any speed
  const CARRYMAX = ENV.GDLM_CARRYMAX === "0" ? Infinity : +(ENV.GDLM_CARRYMAX || 1.25);
  // a dash along a block that sinks goes down with it (Magic #4 39853981 in GD, 2026-12-29, 5802-5850: a ball on a 467, 0.21 to 0.74 a tick). ONE sighting. GDLM_CARRYDASH=0 = it stays level
  const CARRYDASH = ENV.GDLM_CARRYDASH !== "0", carryDash = s => CARRYDASH && !!s.dashing && s.vy === 0, dashStays = (s, objs) => { const g = objs.find(b => b.i === s.gI); if (g) s.gMy = upOf(g); return !!g; };
  // ...and one that is switched on under him while he dashes takes him down onto it at once if the place it was built at reaches into him (39853981 in GD, 5794: a ball
  // 0.52, and in another play 2.47, over a 467 that had sunk 8 units while it was off; four plays, one spot). GDLM_DASHON=0 = he stays level
  // a cube jumping against a low roof tick after tick has no ground left to jump from when roof and floor vanish together: he falls, no last jump (Swaggy 152702190 in GD, 2027-01-02, 12950: -0.215; 13938 the tick after a green orb in such a room, the same). His last tick has to be such a jump or orb (evA): on a fresh press off a block that goes that tick he jumps in GD (152895958, 9833; 116662608, 5313; 25886024, 89521875, 137210453). GDLM_ROOMGONE=0 = one more jump, into the open
  const ROOMGONE = ENV.GDLM_ROOMGONE !== "0";
  const roomGone = (s, objs, h) => { if (ROOMGONE && s.mode === "cube" && s.grounded && s.wasHeld && s.vy === 0 && s.off && !s.onSlope && s.evA && /^jump$|orb/.test(s.evA) && s.y - h > 0.5 && s.y + h < s.ceilY - 0.5 &&
    !objs.some(q => (q.kind === "solid" || q.kind === "slope") && q.x0 <= s.x + h && q.x1 >= s.x - h && (s.grav === 1 ? q.y1 >= s.y - h - 2 && q.y0 < s.y : q.y0 <= s.y + h + 2 && q.y1 > s.y))) s.grounded = false; };
  const DASHON = ENV.GDLM_DASHON !== "0", dashOnto = (s, objs, off0, h) => {
    roomGone(s, objs, h);
    if (!DASHON || off0 === s.off || !off0 || !s.dashing || s.vy !== 0 || s.gI !== undefined || s.grav !== 1) return 0;
    const b = objs.find(b => b.dyn && b.kind === "solid" && !b.obb && s.x + h > b.x0 && s.x - h < b.x1 && s.y - h > b.y1 && s.y - h < b.y1 - (b.my || 0) && String(b.o.props[57] || "").split(".").some(g => off0[g] && !s.off[g]));
    if (!b) return 0; const y = s.y; s.y = b.y1 + h; standOn(s, b); return s.y - y;
  };
  // a falling ball that reaches a block only with its front edge, where a steep slope's foot stands on that block's corner, is not set on the block: it falls on until the slope has it (Lava #3 28127292
  // in GD, 6260-6263: 0.3, 1.6 and 2.9 over the edge, 1 to 5 under the top, then on the slope; ONE sighting). GDLM_BALLFOOT=0 = it stands on the block
  // ...on a flatter slope's foot too (Happy Land 151163186, 2027-01-02, 1881: 1:2, 1.7 over the edge, 1.3 and 2.8 under the top, then on the slope's line drawn on before its foot; GDLM_BALLFOOTLOW=0 = steep ones alone), and a falling
  // swing by a steep one, any thin block up to 6 under the foot (the same play, 5332: 0.6 over the edge, GD set it on the slope's line two ticks later, ours 2.9 higher on the line under the block's top; GDLM_SWINGTOFOOT=0 = set on it). ONE sighting each
  const BALLFOOT = ENV.GDLM_BALLFOOT !== "0", BALLFOOTLOW = ENV.GDLM_BALLFOOTLOW !== "0", SWINGTOFOOT = ENV.GDLM_SWINGTOFOOT !== "0", ballFoot = (s, b, objs, h) => { const sw = s.mode === "swing";
    return (sw ? SWINGTOFOOT : BALLFOOT && s.grav === 1) && !s.mini && s.vy < 0 && s.x + h - b.x0 < 5 && objs.some(q => q.kind === "slope" && !q.ceil && q.up > 0 && (q.rise > 1.9 || BALLFOOTLOW && !sw) && Math.abs(q.x0 - b.x0) < 0.5 && (Math.abs(q.y0 - b.y1) < 0.5 || sw && b.y1 < q.y0 && b.y1 > q.y0 - 6)); };
  // a held ship that rises off a sinking block leaves from where it stood, not from where the block went that tick, as a jump does (Astro 139882519 in GD, 5079: 0.91 higher; one sighting). GDLM_SHIPLEAVE=0 = from the block
  const SHIPLEAVE = ENV.GDLM_SHIPLEAVE !== "0", shipLeaves = (s, m) => SHIPLEAVE && m === "ship" && !s.dashing && s.vy * s.grav > 0;
  // a robot a teleport puts on the ground jumps on a held button a tick later than one that lands (Abyss of Darkness 49896559 in GD, 11556-11558; one sighting; the cube jumps at once: 89496627, 1176). GDLM_ROBOTTP=0 = at once
  const ROBOTTP = ENV.GDLM_ROBOTTP !== "0", robotLate = (s, inp) => ROBOTTP && s.tpAt === s.tick - 1 || ROBOTLET && !inp.held && !inp.press;
  // a press let go in the air before he lands is none for a robot, as for a ball, spider and UFO: he jumps on the next one (Water #3 81764520 in GD, 2027-01-01, 28275-28278: pressed, let go a tick before
  // landing, pressed again: 4.568 from that press, ours 4.374 a tick sooner). GDLM_ROBOTLET=0 = the cube's one tick of grace
  const ROBOTLET = ENV.GDLM_ROBOTLET !== "0";
  function goWith(s, objs, sp, h) {   // how far the block under him took him this tick
    const g = objs.find((b) => b.i === s.gI), dy = g ? upOf(g) - s.gMy : 0;
    if (Math.abs(dy) > CARRYMAX) return 0;
    if (s.grav === 1 ? dy < 0 : dy > 0) {
      // ...but not on the tick that takes the player past the last block moving with it (level 19 tick 5951)
      const nx = s.x + sp.x * C.DT, face = s.grav === 1 ? "y1" : "y0";
      if (objs.some((b) => b.kind === g.kind && upOf(b) === upOf(g) && Math.abs(b[face] - g[face]) < 0.01 && nx + h > b.x0 && nx - h < b.x1)) { s.y += dy; return dy; }
    }
    return 0;
  }
  function flipStands(w, s, h, body) {
    for (const q of body) if (q.kind === "solid" && !q.oneway && touching(s, q)) {
      const over = s.grav === 1 ? q.y1 - feetOf(s, h) : feetOf(s, h) - q.y0;
      if (over >= 0 && over <= LAND) { s.y = s.grav === 1 ? q.y1 + h : q.y0 - h; s.vy = 0; s.grounded = true; standOn(s, q); applySnap(w, s, q); return; }
    }
  }
  // blocks of stepOne kept out of it: V8 stops optimizing a function over 61440 bytes of bytecode (tests/fast_states.js)
  // upside down, falling up fast past the end of a block where a ceiling slope climbs away from it, his foot point past that end: the block's last bit beside the
  // slope does not catch him, however far the line still is (Tartarus 59075347 in GD, 2026-12-28, tick 5440: 0.94 over the block, 7 to go to the line; the
  // slope's spikes kill him a tick later). ONE sighting. GDLM_SLOPEAWAY=0 = he lands on the block
  // a ship's press goes on to the other orb on the toggle orb's spot with kA40 off too, as the UFO's and the robot's do (Avernus 89496627 in GD, 2026-12-28, tick 418:
  // a blue orb flipped it). GDLM_SHIPTOGGLE=0 = spent on the toggle orb
  const SHIPTOGGLE = ENV.GDLM_SHIPTOGGLE !== "0";
  // an upside-down robot meets a ceiling slope as the cube does (Zodiac 52374843 in GD, 2026-12-28, 4049: a mini one past a 2:1 slope's low end lands on the block behind it;
  // the sim threw it off down the slope at -11.54). GDLM_ROBOTUD=0 = it slides down any it meets
  const ROBOTUD = ENV.GDLM_ROBOTUD !== "0";
  const SLOPEAWAY = ENV.GDLM_SLOPEAWAY !== "0";
  const slopeAway = (s, b, objs, h) => SLOPEAWAY && objs.some(o => o.kind === "slope" && o.ceil && o.down < 0 && Math.abs(o.x0 - b.x1) < 0.5 && Math.abs(o.y0 - b.y0) < 0.5 && s.x - h * Math.tan(Math.atan(o.rise) / 2) > o.x0);
  function fallSlope(s, b, objs, h, wasSlope, vyMoved, yMoved) {
          const q = objs.find(o => o.kind === "slope" && !o.ceil && o.up < 0 && Math.abs(o.x0 - b.x1) < 0.5 && Math.abs(o.y1 - b.y1) < 0.5 && s.x - h * Math.tan(Math.atan(o.rise) / 2) > o.x0);
          const line = q && slopeTop(q, s.x, undefined, h);
          if (q && line !== null && ((!wasSlope && vyMoved < -1 && yMoved - h < line + 0.1) || (wasSlope && s.slopeI === q.i && yMoved - h < b.y1 - 1))) { s.y = Math.min(s.y, line + h - 1e-6); return true; }   // 0.015 over the line there: still set on it; a cube that walks here (one tick of gravity) stays on the block
    return false;
  }
  function tipTouch(s, b, h, wasSlope, yMoved) {
        if (TIPPUSH && !s.mini && b.down > 0 && s.vy < -5 && s.x + h > b.x0 && s.y < b.y1 && s.y + h > b.y0) {
          const line = b.y1 - (s.x - b.x0) * b.rise - h * Math.hypot(1, b.rise);
          if (s.y > line) s.y = line;
          return true;
        }
        // an upside-down cube that flew over the slope's line, drawn on before its high end, is on the slope for GD even when a flat block
        // ahead of the slope holds it lower in the same tick: a jump on the next tick takes the slope's quarter (Hexagon Force in GD,
        // 2026-12-25, P2 tick 7742: 11.917 = 11.420 + 0.497 off a flat block 6 before a 2:1 slope; tick 6030, 2 short of the line: 11.420).
        // GDLM_SLOPETOUCH=0 = no bonus
        if (SLOPETOUCH && !s.mini && b.down > 0 && s.grounded && !wasSlope && !s.onSlope && s.x + h > b.x0 && s.y + h > b.y0) {
          const px = s.x + h * Math.tan(Math.atan(b.rise) / 2);
          if (yMoved + h > b.y1 + (b.x0 - px) * b.rise) { s.onSlope = true; s.slopeRise = b.rise; }
        }
    return false;
  }
  // a mini wave flying against its gravity (an upside-down one diving, an upright one rising) along a slope it is beside: GD kills it on sight of the slope's
  // box when its middle is within 5 x the steepness + 3 of the line, parallel or not (Acheron 73667628, 4627: 7.2 off a 2:1 slope; Sakupen Hell 23262780, 10409: 11.3;
  // alive at 13.1 and more in 2,900 ticks beside such slopes in recorded plays, and with under 1 of its box past the peak's height). GDLM_WAVESIDE=0 = only its box counts
  // ... the limit is nearer: one diving along a 2:1 slope 12.09 over it, its box 3 under the peak, flies on for 20 ticks (Digital Descent 37456092 in GD, 2027-01-02, 16522-16543). The 11.3 above lies on a spiked slope, which kills by itself: between 7.15 dead and 12.09 alive
  // nothing is measured, 5 x the steepness + 1.7 is a GUESS. GDLM_SIDECUT=3 = as before
  const WAVESIDE = ENV.GDLM_WAVESIDE !== "0", SIDECUT = ENV.GDLM_SIDECUT === undefined ? 1.7 : +ENV.GDLM_SIDECUT;
  const waveSide = (s, b, F) => {
    if (!(WAVESIDE && s.mini && b.rise > 1.5) || s.x < b.x0 || s.x > b.x1 || s.dArm > 0 || (F ? s.y - 3 > b.y1 - 1 || s.y < b.y0 : s.y + 3 < b.y0 + 1 || s.y > b.y1)) return false;
    const d = F ? s.y - b.y1 + b.rise * (b.up > 0 ? b.x1 - s.x : s.x - b.x0) : b.y0 + b.rise * (b.down > 0 ? b.x1 - s.x : s.x - b.x0) - s.y;
    if (d >= 5 * b.rise + SIDECUT) return false;
    s.dead = true; s.why = "slope"; s.killer = b.o; return true; };
  // a wave rising into the flat underside of a floor slope dies by its box, past the slope's end too (6939821, 9376: a mini wave .56 past it, 2.4 of its box
  // under it, 2.6 in). GDLM_WAVEBASE=0 = only while its middle is under it
  const WAVEBASE = ENV.GDLM_WAVEBASE !== "0";
  // ... and with its middle under the slope too, near its low end, as in waveSide: Sonic Wave 26681070 in GD, 2026-12-28, tick 11083: a mini wave 3 up into the base of a falling 2:1
  // slope, 10 under its line, dead; the simulation flew through the corner and out over the line. GDLM_WAVEIN=0 = through
  const WAVEIN = ENV.GDLM_WAVEIN !== "0";
  const waveIn = (s, b) => { if (!(WAVEIN && s.mini && b.rise > 1.5) || s.vy <= 0 || s.dArm > 0 || s.x < b.x0 || s.x > b.x1 || s.y + 3 <= b.y0 + 1) return false;
    const d = b.y0 + b.rise * (b.up > 0 ? s.x - b.x0 : b.x1 - s.x) - s.y; if (d <= 0 || d >= 5 * b.rise + 3) return false; s.dead = true; s.why = "slope"; s.killer = b.o; return true; };
  const waveFloor = (s, b, WSK) => {
    if (waveIn(s, b)) return true;
    if (WAVEBASE && s.vy > 0 && !(s.dArm > 0) && s.y < b.y0 && s.y + WSK > b.y0 + 1 && s.x > b.x1 && s.x - WSK < b.x1 - 1) { s.dead = true; s.why = "slope"; s.killer = b.o; return true; }
    return s.grav === -1 && (s.vy < 0 && waveSide(s, b, true) || !FLIPWAVE && flipDive(s, b, WSK)); };
  // a ship thrown off a slope's top faster than its up cap (8) is not cut to it, it comes back as off a red pad (Fexty 25449475, 3760 to 3763: 11.836, 11.733,
  // 11.63 let go; 2:1 at 3x). GDLM_SHIPOVERTOP=0 = cut the tick after
  const SHIPOVERTOP = ENV.GDLM_SHIPOVERTOP !== "0", RIDEZERO = ENV.GDLM_RIDEZERO !== "0";
  // an upside-down UFO a steep slope throws faster than its own limit (6.4) keeps that speed and gains, as the ship does: Acheron 73667628 in GD, 2026-12-28, tick
  // 5953: 9.798, 9.884, 9.97. GDLM_UFOOVER=0 = held to 6.4 at once
  const UFOOVER = ENV.GDLM_UFOOVER !== "0";
  // an upside-down cube a ceiling slope throws at its end keeps that tick's gravity step, 0.0486 up: 5 of 5 in GD (Fexty 25449475, 2026-12-28, tick 7364; 19862531,
  // 28794068, 9229228 twice), not one that met the slope only the tick before (86407629, 531). GDLM_UDTHROW=0 = no step
  // ...and one that came onto that slope's line, drawn on before it, while flying away from it is let go at the end, not thrown: Future demoness 9229228 in GD,
  // 2026-12-28, tick 12125: 0.216. ONE sample. GDLM_SLOWLINE=0 = thrown
  const slowEnd = s => { if (s.slowL === undefined || s.onSlope) return; if (SLOWLINE && s.slowL >= 0 && s.vy < -2 && !s.act) { s.vy = 0.216; s.slowL = -1 - s.slowL; } else if (s.slowL >= 0) s.slowL = undefined; };
  // an upside-down ball that a rising floor slope meets head-first is pushed up along it, 9 (15) / cos(angle) over the line, keeping its own speed up, as the
  // upright one under a ceiling slope is pushed down (BALLDOWN): Sakupen Hell 23262780 in GD, 2026-12-28, ticks 9042-9051, a mini one, 2:1. GDLM_BALLUP=0 = dead
  // ... one that dashes is on the next slope as soon as its box touches it: on a rising one's line drawn on before its foot, on a falling one's high end (Rever Au Fond 108855943 in GD, 2027-01-01, 9351:
  // 4.7 up at once from a 2:1 slope to a 1:2 one; 9443: 5.7 up, 15 over the top of one that falls ahead, and held there, level, until his box's front is past its low end, 9489; upright, 10929, a mini one 4.5 up). Only while that slope moves: at rest none of it (11004, 11021). Without a dash UNMEASURED. GDLM_DASHNEXT=0 = only once its contact point is there
  const DASHNEXT = ENV.GDLM_DASHNEXT !== "0", dashNext = (w, s, b, h) => DASHNEXT && b.dyn && s.dashing && s.mode === "ball" && s.x + h > b.x0 && (b.up > 0 ? s.x < b.x0 : s.x + (s.grav === 1 ? h * Math.tan(Math.atan(b.rise) / 2) : h) < b.x1) && Math.abs(blockRise(w, s, b)) > 1e-5;
  // ... a tap on that slope does not end the ride: the ticks he rolled up it before count too (Digital Descent 37456092 in GD, 2027-01-01, 9049-9071: 8 rolled + 14 pushed of 24, 13.353 off a 2:1 at 4x; ours 8.498). ONE sighting. GDLM_TAPRIDE=0 = from the tap
  const TAPRIDE = ENV.GDLM_TAPRIDE !== "0";
  const BALLUP = ENV.GDLM_BALLUP !== "0", ballUp = (s, b, h, objs, w) => { if (s.grav === 1 && b.up < 0 && !b.ceil && dashNext(w, s, b, h) && s.y - h < b.y1 && s.y - h > b.y1 - C.SNAP - 2) { s.y = b.y1 + h; s.vy = 0; s.onSlope = s.grounded = false; return true; } if (!BALLUP || s.grav !== -1 || !(b.up > 0 || dashNext(w, s, b, h)) || s.y - h < b.y0 && !(dashNext(w, s, b, h) && s.y > b.y0)) return false; const px = s.x + h * Math.tan(Math.atan(b.rise) / 2); if (px < b.x0 && !dashNext(w, s, b, h) || s.x - h >= b.x1) return false;
    const top = px > b.x1 || b.up < 0 ? b.y1 : b.y0 + (px - b.x0) * b.rise; if (s.y - h >= top || s.y - h < top - C.SNAP - 2) return false; s.y = top + h; if (s.vy < 0) s.vy = 0; if (!(s.buT >= s.tick - 1)) s.buS = s.tick - (TAPRIDE && s.act === "tap" && s.slT || 0); s.buT = s.tick; pushSlope = b; s.og = false; s.buR = b.rise; crushed(s, objs); return true; };
  function ballRisen(s, b) { s.vy = 0; s.grounded = true; s.onSlope = false; standOn(s, b); s.buS = undefined; s.buT = s.tick; s.buR = s.slopeRise; }
  // ... and thrown off its end by as long as it was pushed (Cursed #3 69487890 in GD, 2026-12-29, 10914: 4.107 after 9 ticks). GDLM_UPTICKS=0 = always the full throw
  const UPTICKS = ENV.GDLM_UPTICKS !== "0";
  const ballUpOff = (s, sp) => { if (s.buT === s.tick) return; const on = UPTICKS && s.buS ? s.buT - s.buS + 1 : 1e3; s.buT = undefined; if (s.mode === "ball" && s.grav === 1 && s.grounded && !s.act) { s.vy = launchOff(s.buR, sp, 1e3, "ball"); s.grounded = false; } if (s.mode === "ball" && s.grav === -1 && !s.grounded && !s.act && s.vy > 0) s.vy = Math.max(s.vy, launchOff(s.buR, sp, on, "ball")); };
  const UDTHROW = ENV.GDLM_UDTHROW !== "0", udThrow = s => { if (UDTHROW && s.mode === "cube" && s.grav === -1 && !s.onSlope && !s.grounded && !s.act && !s.dead && s.vy < -2) s.y += 0.0486; slowEnd(s); };
  // a cube still rising faster than 5 that a rising slope catches is carried up along it but has not landed: it keeps its speed, gravity goes on, and a held
  // button does not jump until it is down to 5 (Fexty 25449475 in GD, 2026-12-28, ticks 10268-10278: 7.072 ... 5.128, then 0; 26095850, 6784; at 2.66 it
  // lands and jumps at once: 26897899, 2625). GDLM_RISEON=0 = landed at any speed
  let riseWas = false;   // a slope carried him the tick before this one too (read in the same step only)
  const RISEON = ENV.GDLM_RISEON !== "0", risesOn = (s, h, top, m) => { if (!RISEON || s.grav !== 1 || s.y - h >= top || s.y - h < top - m) return false; s.y = top + h; if (s.riseT !== s.tick) riseWas = s.riseT === s.tick - 1; s.riseT = s.tick; return true; };   // (that time counts for the throw at the top: 12 ticks of 24, 5.562)
  // a cube flying off a surface head-first into the thin low end of a slope on its head's side dies once that point is nearer its middle than its half
  // (Future demoness 9229228 in GD, 2026-12-28, tick 12098: a mini cube upside down, the point 7.3 away dead, 9.04 a tick before alive). ONE sample; the
  // full size by the same measure. GDLM_TIPHEAD=0 = flies through
  // ...and one with its middle over a slope on its head's side dies once the small kill box (4.5 each way) reaches that slope's line, going away from it too (Crystal #5 36792656 in GD,
  // 2026-12-28, 20594: upside down, 12 over a falling 2:1 line, 13.5 reaches; the nearest of about 100 others in the recorded plays that lived was 15.4). ONE death; an upright cube
  // under a ceiling slope is left as it was. GDLM_HEADCUT=0 = flies on
  const HEADCUT = ENV.GDLM_HEADCUT !== "0", headCut = (s, b, h) => { if (!HEADCUT || s.grav !== -1 || b.ceil || !b.up || s.x < b.x0 || s.x > b.x1) return false;
    const d = s.y - (b.up > 0 ? b.y0 + (s.x - b.x0) * b.rise : b.y1 - (s.x - b.x0) * b.rise); if (d < 0 || d >= h * 0.3 * (1 + b.rise)) return false; s.dead = true; s.why = "slope"; s.killer = b.o; return true; };
  // EXPERIMENT, off: a cube standing on a floor dies as his box touches the foot of a rising slope that lies level with his middle, a steep ceiling slope's tip at the same spot
  // (Portal #3 93878047 in GD, 2026-12-28, 20707: the only such meeting in the recorded plays, which of the two slopes does it is OPEN). GDLM_FOOTMID=1 = he dies
  const FOOTMID = ENV.GDLM_FOOTMID === "1", footMid = (s, b, h) => { if (s.grav !== 1 || !s.grounded || s.onSlope || b.ceil || !(b.up > 0) || s.x >= b.x0 || s.x + h <= b.x0 || Math.abs(b.y0 - s.y) > 4) return false; s.dead = true; s.why = "slope"; s.killer = b.o; return true; };
  // the robot too (Artificial Ascent 27122654 in GD, 2026-12-30, 32989: the point of a wedge of two 45-degree slopes 3 under its middle, falling off at -1.1; the sim flew on and was pushed
  // under the lower one). ONE sighting. GDLM_ROBOTHEAD=0 = the cube only
  // ...and an upright one under the low corner of a ceiling slope that climbs away ahead, that corner nearer its middle than 0.86 of its half: Plasma Pulse Finale 38655495 in GD, 2027-01-02,
  // 9674: 12.79 dead (its head 2.3 in), 12.98 the tick before alive. Robots only: cubes live at 10.6 and 12.9 (26681070, 15855; 76421638, 15550). ONE death. GDLM_ROBOTCORNER=0 = flies on
  const ROBOTCORNER = ENV.GDLM_ROBOTCORNER !== "0", robotCorner = (s, b, h) => { if (!ROBOTCORNER || s.mini || s.grounded || !b.ceil || !(b.down < 0) || s.y >= b.y0 || s.x > b.x0 || Math.hypot(b.x0 - s.x, b.y0 - s.y) >= h * 0.86) return false; s.dead = true; s.why = "slope"; s.killer = b.o; return true; };
  const ROBOTHEAD = ENV.GDLM_ROBOTHEAD !== "0", robotHead = (s, b, h) => s.grav === 1 ? robotCorner(s, b, h) : ROBOTHEAD && tipHead(s, b, h);
  // a full-size cube upside down that comes down on the high end of a falling 2:1 floor slope dies as its rear corner goes under that slope's line (Digital Descent 37456092 in GD,
  // 2027-01-02, 15467: 0.37 under, at -3.9; the tick before, the corner not yet past the end, alive). On 1:2 and 1:1 slopes the corner goes 1.26 and 0.77 under and it lives
  // (75206202, 15008; 8660411, 1976), so the steep ones only. ONE death, no steep one lived. GDLM_STEEPREAR=0 = flies on
  const STEEPREAR = ENV.GDLM_STEEPREAR !== "0", steepRear = (s, b, h) => { if (!STEEPREAR || s.grav !== -1 || s.mode !== "cube" || s.mini || b.ceil || !(b.up < 0) || b.rise < 1.5 || s.vy >= 0) return false;
    const c = s.x - h; if (c <= b.x0 || c >= b.x1 || s.y - h >= b.y1 - (c - b.x0) * b.rise || s.y - h < b.y0) return false; s.dead = true; s.why = "slope"; s.killer = b.o; return true; };
  const TIPHEAD = ENV.GDLM_TIPHEAD !== "0", tipHead = (s, b, h) => { if (s.grav === -1 && s.mini && b.ceil && s.slopeI === b.i && s.wasG && pastHighEnd(s, b, h, 0)) return true; if (headCut(s, b, h) || steepRear(s, b, h) || FOOTMID && footMid(s, b, h)) return true; if (!TIPHEAD || s.grav !== -1 || s.vy >= 0 || b.up === undefined) return false;
    const x = b.up > 0 ? b.x0 : b.x1, dx = b.up > 0 ? x - s.x : s.x - x; if (dx < 0 || Math.hypot(dx, s.y - b.y0) >= h * 0.9) return false; s.dead = true; s.why = "slope"; s.killer = b.o; return true; };
  // the small kill box (9) meets a block's edge exactly = dead: The Hell zone 142942 in GD, 2026-12-28, tick 12728: a cube at x 16525.5, the slab from 16530. GDLM_INNEREDGE=0 = overlap
  const INNEREDGE = ENV.GDLM_INNEREDGE !== "0", innerHit = (s, b, i) => INNEREDGE ? s.x - i <= b.x1 && s.x + i >= b.x0 && s.y - i < b.y1 && s.y + i > b.y0 : ov(s.x - i, s.x + i, s.y - i, s.y + i, b);
  // an upside-down ball coming down slower than the ceiling slope it meets is taken by it like one going up: vy 0 on it, held a tick at the low end, thrown (a mini
  // one, Sakupen Hell 23262780 in GD, 2026-12-28, ticks 8986-8994). GDLM_UDBALLSLOW=0 = pushed down at the slope's speed and let go with it
  const UDBALLSLOW = ENV.GDLM_UDBALLSLOW === "0" ? 0 : 1;
  // a wave that flies into the tall upright end of a slope ahead of it dies as on a block's side (Sonic Wave 26681070 in GD, 2026-12-28, 11085: a mini one 1.9 in, 6.9 under the top). 15 plays
  // live with up to 1.15 in from the side, or up to 0.86 from the corner. Seen on a floor slope; a ceiling one by the same rule. GDLM_WAVEWALL=0 = only once its middle is over the slope
  const WAVEWALL = ENV.GDLM_WAVEWALL !== "0";
  const waveWall = (s, b, k) => { if (!WAVEWALL || s.dArm > 0 || s.x >= b.x0 || s.x + k <= b.x0 + 1.2 || !(b.ceil ? b.down < 0 : b.up < 0) || s.y - k >= b.y1 - 1 || s.y + k <= b.y0 + 1) return false;
    s.dead = true; s.why = "slope"; s.killer = b.o; return true; };
  // a wave past the thin low end of a slope dies when its middle crosses the slope's line, drawn on past that end, while its small box is still over the slope:
  // Acheron 73667628 in GD, 2026-12-28, tick 8255: rising 4.5 past the end of a 45-degree ceiling slope, 1.1 over the line (2.8 under it a tick before: alive);
  // three waves over floor slopes' ends with only a corner in lived (28794068, 76962930, 25706351). GDLM_WAVEPAST=0 = nothing past the end
  const WAVEPAST = ENV.GDLM_WAVEPAST !== "0", wavePast = (s, b, h) => { const k = s.mini ? 3 : 5, past = s.x - b.x1; if (wavePeak(s, b) || waveWall(s, b, k)) return true; if (!WAVEPAST || past <= 0 || past >= k || WAVEUDTIP && b.ceil && s.grav === -1 && s.dArm > 0) return false;
    const d = b.ceil ? b.down > 0 && s.vy > 0 && s.y - k < b.y0 ? s.y - b.y0 + past * b.rise : 0 : b.up < 0 && s.vy < 0 && s.y + k > b.y0 ? b.y0 - past * b.rise - s.y : 0; if (d <= 0) return false; s.dead = true; s.why = "slope"; s.killer = b.o; return true; };
  // a cube a portal turns into a ship is held by a block its head has gone into on that very tick: GD takes the portals before the blocks (Future demoness
  // 9229228, 2026-12-28, tick 11648: 0.38 in, set back to 159, vy 0). GDLM_PORTALHEAD=0 = the tick after
  // ...and a wave it turns into a UFO on a block its new feet are in: Lava #2 28794068, 10009, 6.3 in, set on top at vy 0. ONE sample. GDLM_PORTALFEET=0 = falls on through a one-way one
  // a wave pressed on a block (a D block armed) that turns into a cube: the blocks GD lists after the portal are met by the cube, where the wave's own step had taken him, not where the
  // block put the wave back: his small kill box is in the block and he dies (Spooky #1 75191065 in GD, 2026-12-28, 18119, two routes). Only a block over his head: one under his feet he lands on (Dash, 20728). GDLM_WAVETURNED=0 = stands under it
  const WAVETURNED = ENV.GDLM_WAVETURNED !== "0", waveTurned = (s, objs, y1) => { const i = C.INNER / 2; if (!WAVETURNED || s.dead || Math.abs(s.y - y1) < 0.01) return;
    const p = objs.find(b => b.kind === "mode" && b.d.mode === "cube" && touching(s, b)); if (p) for (const b of objs) if (b.kind === "solid" && !b.oneway && (cellOf(b) - cellOf(p) || b.i - p.i) > 0 && (s.grav === 1 ? b.y0 >= s.y : b.y1 <= s.y) && ov(s.x - i, s.x + i, y1 - i, y1 + i, b)) { s.dead = true; s.why = "block"; s.killer = b.o; return; } };
  const PORTALFEET = ENV.GDLM_PORTALFEET !== "0", portalFeet = (s, objs) => { const h = halfOf(s); if (s.dead || s.grav !== 1 || s.vy >= 0) return;
    for (const b of objs) if (b.kind === "solid" && s.x + h > b.x0 && s.x - h < b.x1 && s.y - h < b.y1 && s.y - h >= b.y1 - 10) { s.y = b.y1 + h; s.vy = 0; s.grounded = true; return; } };
  const PORTALHEAD = ENV.GDLM_PORTALHEAD !== "0", portalHead = (s, objs) => { const h = halfOf(s), g = s.grav; if (s.dead || s.vy * g <= 0) return;
    for (const b of objs) if (b.kind === "solid" && s.x + h > b.x0 && s.x - h < b.x1) { const d = g > 0 ? s.y + h - b.y0 : b.y1 - s.y + h; if (d > 0 && d <= C.FLY_SNAP) { s.y -= g * d; s.vy = 0; return; } } };
  // a UFO a slope throws faster than its top speed keeps it as the ship does (Death #2 43923301 in GD, 2026-12-29, 5237: 8.342, then 8.213). GDLM_UFOOVERTOP=0 = 8 at once
  const UFOOVERTOP = ENV.GDLM_UFOOVERTOP !== "0", topOff = (s, m, v) => { if (m === "ship") { if (TOPKEEP && (s.mini || s.coT === s.tick - 1) && v * s.grav > s.vy * s.grav) s.vy = v; overOff(s); } else if (UFOOVERTOP && m === "ufo") overOff(s); };
  const overOff = s => { if (SHIPOVERTOP && s.vy * s.grav > (s.mini ? 9.412 : C.SHIP_UP)) s.boost = true; };
  // a cube rising past the underside of a block that turns into a ship there is set under the block the same tick, since the blocks come after the portal
  // (ICE Carbon 814678 in GD, 496: head 3.6 in, y 285 and vy 0 at once; not with it 9.4 in, The Hell origin 29386981, 5510). GDLM_SHIPUNDER=0 = a tick later
  const SHIPUNDER = ENV.GDLM_SHIPUNDER !== "0";
  const shipUnder = (s, m, body) => { if (!(SHIPUNDER && m === "cube" && s.mode === "ship" && !s.dead && s.vy * s.grav > 0)) return;
    const k = halfOf(s), g = s.grav; for (const q of body) if (q.kind === "solid" && !q.oneway && q.x1 > s.x - k && q.x0 < s.x + k) { const f = g === 1 ? q.y0 : -q.y1, d = s.y * g + k - f;
      if (d > 0 && d <= C.FLY_SNAP) { s.y = (f - k) * g; s.vy = 0; return; } } };
  // a cube at the top of a slope is thrown off it for a tick though a less steep slope carries on from there, and rides that one from the tick after, its ride
  // counted anew (Future demoness 9229228 in GD, 2516: 2:1 into 45 degrees; into an equal or steeper one he rides on, 30 of 30). GDLM_STEEPOFF=0 = he rides on
  const STEEPOFF = ENV.GDLM_STEEPOFF !== "0";
  const steepOff = (s, m, sp, rise0, rideT, y) => { if (!(STEEPOFF && m === "cube" && s.mode === m && s.grav === 1 && !s.dead && s.onSlope && rise0 > 0 && s.slopeRise > 0 && s.slopeRise < rise0 - 0.1)) return false;
    s.vy = launchOff(rise0, sp, rideT, m); s.y = y; s.slT = undefined; s.slopeEdge = s.onSlope = s.grounded = false; return true; };
  // a UFO riding up a slope that a trigger is lifting is put on the peak as soon as its box's front is past it, when the slope falls again from there, and thrown off at once (snow
  // 137210453 in GD, 7733 and 7771: top + 15, the launch to the digit after 12 ticks and after 1). On slopes standing still it rides on to the top (7 plays); full-size only, others UNMEASURED.
  // GDLM_UFOPEAK=0 = it rides on. And a block that sets the UFO higher than the slope it rides (5.8 at 7716) ends the ride: the tick after it is thrown with the slope's launch
  // (3.741 after 13 ticks, 7717), as an upside-down one is (LIFTEDOFF). GDLM_UFOLIFT=0 = no throw
  const UFOPEAK = ENV.GDLM_UFOPEAK !== "0", UFOLIFT = ENV.GDLM_UFOLIFT !== "0";
  // a ship climbing a floor slope that a portal makes mini is off it and thrown, as off a ceiling slope (shrunkOff): Buzz Wave 152894176 in GD, 2026-12-29, tick 7303: 5.918 after 12 ticks
  // of ride. That it rode at full size is read off its height over the slope's line. The ship only, right way up: the rest is not measured. GDLM_SHRINKFLOOR=0 = it falls back onto the slope
  const SHRINKFLOOR = ENV.GDLM_SHRINKFLOOR !== "0";
  const shrunkFloor = (s, sp, rideT, px0, py0, objs) => { const b = objs.find(q => q.i === s.slopeI); if (!b || b.ceil || !(b.up > 0)) return;
    if (Math.abs(b.y0 + (px0 + 15 * Math.tan(Math.atan(b.rise) / 2) - b.x0) * b.rise + 15 - py0) < 0.6) { s.vy = launchOff(b.rise, sp, rideT, "ship"); s.slT = undefined; } };
  const ufoPeak = (s, m, sp, rideT, px0, py0, objs, h) => { if (SHRINKFLOOR && m === "ship" && h === 9 && rideT && s.mode === m && s.grav === 1 && !s.onSlope && !s.grounded && !s.dead && s.slopeRise > 0) shrunkFloor(s, sp, rideT, px0, py0, objs);
    if (UFOLIFT && m === "ufo" && s.mode === m && s.grav === 1 && !s.dead && rideT && s.onSlope && s.slopeRise > 0 && s.vy > 0 && s.y - py0 - (s.x - px0) * s.slopeRise > 1 && launchOff(s.slopeRise, sp, rideT + 1, m) > s.vy) s.slopeEdge = true;
    if (!(UFOPEAK && m === "ufo" && s.mode === m && s.grav === 1 && !s.mini && !s.dead && s.onSlope && s.slopeRise > 0 && s.y - py0 - (s.x - px0) * s.slopeRise > 0.005)) return false;
    const a = objs.find(b => b.i === s.slopeI); if (!a || a.ceil || !(a.up > 0) || s.x + h <= a.x1 || !objs.some(b => b.kind === "slope" && !b.ceil && b.up < 0 && Math.abs(b.x0 - a.x1) < 0.5 && Math.abs(b.y1 - a.y1) < 0.5)) return false;
    s.vy = launchOff(a.rise, sp, rideT, m); s.y = a.y1 + h; s.slT = undefined; s.slopeEdge = s.onSlope = s.grounded = false; return true; };
  // an upright flier a falling ceiling slope pushes down is set under the flat block at its low end as soon as his box's front reaches the block, when a trigger is moving the two (up to a
  // landing's 10 deep, his speed kept): Artificial level 139168426 in GD, 2026-12-28, 8589 (8.5) and 11981, and 75191065, 4644 (7.9). A slope there instead of a flat block: seen once, a tick later (75191065, 4664), OPEN. On pieces that stand still, moved
  // before or not, the slope takes him on to its end: 41 rides of 41 (moved before: 28200611, 5278). GDLM_CEILFLAT=0 = the slope takes him on
  const CEILFLAT = ENV.GDLM_CEILFLAT !== "0";
  const ceilFlat = (w, s, objs, h) => { if (!(CEILFLAT && s.grav === 1 && s.cslXe > 0 && s.cslY0 !== undefined && FLY[s.mode] && !s.dead)) return;
    for (const b of objs) if (b.kind === "solid" && !b.oneway && b.dyn && Math.abs(b.x0 - s.cslXe) < 3 && Math.abs(b.y0 - s.cslY0) < 1 && s.x + h > b.x0 && s.y + h > b.y0 && s.y + h <= b.y0 + 10 && Math.abs(blockRise(w, s, b)) > 1e-4) { s.y = b.y0 - h; s.cslEdge = b.i; return; } };   // ... and thrown down off the slope the tick after (75191065, 4645: -3.453, the launch after 12)
  const udLeave = (s, m, px0) => { if (udExt(m) && s.mode === m && s.grav === -1 && !s.mini && !s.grounded && !s.act && !s.dead) s.vy = Math.round((s.x - px0) / C.DTS * s.udL * 900) / 1000; s.udL = undefined; };
  // a falling ball too is pushed down out of the underside of a block a trigger moved, its speed kept (Digital Descent 37456092 in GD, 2026-12-26, 2883: 0.5 deep in a sinking block it
  // falls past). 4.6 and 4.9 deep he falls on (152685340, 2883; 27786218, 6916): up to 1, the edge between is open. ONE sighting. GDLM_BALLPUSH=0 = it falls on by itself
  // ... and as deep as the block came at him this tick (Power #5 76421638 in GD, 2026-12-29, 4642-4647: a ball flipped off a block rising 2.62 a tick, 1.9 deep). GDLM_PUSHFAST=0 = up to 1
  // ... and rolls along that face as on a floor from then on (76421638, 4642: 2.015 a tick back; 37456092, 2883: 2.5). GDLM_PUSHROLL=0 = as in the air
  // a ball flipped on the last tick of a rising slope, its line already past the end, leaves with the slope's throw for the time it rode it (76421638, 5442: 4.477, 45 degrees, a long ride; one that only just landed on the tip keeps the flip's own 3.995: 110772842, 8248). GDLM_FLIPEND=0 = with the flip's own
  const FLIPEND = ENV.GDLM_FLIPEND !== "0";
  const flipEnd = (s, sp, h, objs) => { if (!FLIPEND || s.act !== "tap" || s.grav !== -1 || !(s.slopeRise > 0)) return; const b = objs.find(q => q.i === s.slopeI); if (!b || b.ceil || !(b.up > 0) || s.x + h * Math.tan(Math.atan(b.rise) / 2) <= b.x1 || carriesOn(objs, b.x1, b.y1, 1, true)) return; const v = launchOff(b.rise, sp, s.slT || 1, "ball"); if (v > s.vy) s.vy = v; };
  const PUSHROLL = ENV.GDLM_PUSHROLL !== "0"; let pushS = null, pushT = -1;
  // ... and a falling ball whose front has just passed the lowest point of a moved ceiling, where a slope that goes up ahead begins, is set under that point the same way (76421638, 5161: 3.9 in,
  // speed kept, rolls on along it). ONE sample. GDLM_BALLFRONT=0 = it falls on
  const BALLFRONT = ENV.GDLM_BALLFRONT !== "0";
  const ballFront = (s, b, h) => { if (!BALLFRONT || !b.dyn || !b.ceil || s.grav !== 1 || s.vy >= 0 || !(b.down < 0) || s.x + h <= b.x0 || s.x - SPEEDS[s.sp].x * C.DT + h > b.x0 || s.y + h <= b.y0 || s.y + h > b.y0 + 4.5) return false;
    s.y = b.y0 - h; pushS = s; pushT = s.tick; return true; };
  const PUSHFAST = ENV.GDLM_PUSHFAST !== "0";
  const BALLPUSH = ENV.GDLM_BALLPUSH !== "0";
  // ... but not out of a block that stands still that tick, moved before or not: he falls on past it (Gauntlet of Water #3 81764520 in GD, 2026-12-31, 5516 and 5564: 0.65 and 0.78 deep; the two pushes above are by moving ones).
  // GDLM_BALLREST=0 = pushed
  const BALLREST = ENV.GDLM_BALLREST !== "0";
  // ... out of one that comes towards him up to 10 deep, as GD's own margin (Firework 75206202 in GD, 2027-01-01, 16266-16267: 10.31 in its side left alone, 9.56 set under it at his own speed, the block sinking 0.045 a tick). ONE sighting. GDLM_PUSHTEN=0 = falls on
  const PUSHTEN = ENV.GDLM_PUSHTEN !== "0";
  const ballPush = (w, s, b, h) => { if (!BALLPUSH || s.vy * s.grav >= 0 || b.oneway) return false; const deep = s.grav === 1 ? s.y + h - b.y0 : b.y1 - s.y + h; if (BALLREST && Math.abs(blockRise(w, s, b)) < 1e-4) return false; if (!(deep > 0) || deep > 1 && !(PUSHFAST && deep <= blockRise(w, s, b) * -s.grav + 0.01) && !(PUSHTEN && deep <= 10 && blockRise(w, s, b) * s.grav < -1e-4)) return false;
    s.y = s.grav === 1 ? b.y0 - h : b.y1 + h; pushS = s; pushT = s.tick; return true; };
  // a flyer and a block a trigger moved: RISESNAP and CEILPUSH (in the flyers' solids of stepOne)
  // ... not a ship and a block that has come to rest: it flies on past its side as past one that never moved (Sakupen Egg 58002670 in GD, 2026-12-30, 8374: a mini ship rising at 4.44, 4.1 under the top of a
  // block at rest for 60 ticks). GDLM_RISEREST=0 = lifted (2 = no flyer is, under test)
  // ... nor a UFO (Firework 75206202 in GD, 2027-01-01, 16176: thrown up at 6.27 by a pad, 0.8 under the top of a block its group had moved long before: left alone; ONE sighting). GDLM_RISERESTUFO=0 = lifted
  const RISERESTUFO = ENV.GDLM_RISERESTUFO !== "0";
  const RISEREST = +(ENV.GDLM_RISEREST === undefined ? 1 : ENV.GDLM_RISEREST);
  // a ship a blue pad throws off a roof a trigger moves: the pad takes it from the step (PADSHIP), then the moved roof sets it under itself all the same, the pad's speed kept (Force #3 110772842 in GD,
  // 2026-12-30, 19485: 890.987, 9 under the roof, vy -5.120; 0.2 higher without). ONE sample; still roofs leave it. GDLM_ROOFPUSH=0 = left where the step put it
  const ROOFPUSH = ENV.GDLM_ROOFPUSH !== "0";
  const roofPush = (w, s, body, h, y) => { s.y = y; if (ROOFPUSH && s.vy * s.grav < 0) for (const q of body) if (q.kind === "solid" && q.dyn && q.ty && !q.oneway && touching(s, q) && flyMoved(w, s, q, h)) return; };
  // ... and the reach grows by the block's own rise of the tick, as the cube's and robot's does: a UFO 6.11 deep in a thin line rising 0.147 a tick is set on it (Thinking Space II 119544028 in GD,
  // 2026-12-30, 10985; a tick later it was 4.7 deep and the sim had it 0.15 higher, then 1.4 apart). ONE sighting. GDLM_RISEREACH=0 = 6 whatever the block does
  const RISEREACH = ENV.GDLM_RISEREACH !== "0";
  const riseIn = (w, s, b, h) => { const deep = s.grav === 1 ? b.y1 - s.y + h : s.y + h - b.y0; return deep <= C.FLY_SNAP || RISEREACH && b.dyn && deep < 2 * C.FLY_SNAP && deep <= C.FLY_SNAP + blockRise(w, s, b) * s.grav; };
  const flyMoved = (w, s, b, h) => {
    if (RISESNAP && s.vy * s.grav > 0 && riseIn(w, s, b, h) && (!RISEUP || blockRise(w, s, b) * s.grav > (SINKSNAP ? SINKCUT : -0.2)) && !(RISEREST && (s.mode === "ship" || s.mode === "ufo" && RISERESTUFO || RISEREST === 2) && Math.abs(blockRise(w, s, b)) < 1e-4)) {
      if (LIFTSHIP && s.boost && s.mode === "ship" && s.vy * s.grav > C.SHIP_UP) s.vy = 0; s.y = s.grav === 1 ? b.y1 + h : b.y0 - h; if (CEILAWAY) s.vy = s.grav * Math.max(s.vy * s.grav, ceilAway(w, s, b) * s.grav); return true; }
    if (CEILPUSH && s.vy * s.grav < 0 && (s.grav === 1 ? s.y + h <= b.y0 + C.FLY_SNAP && s.y < b.y0 : s.y - h >= b.y1 - C.FLY_SNAP && s.y > b.y1) && (!PUSHTO || !(b.dyn && b.ty) || blockRise(w, s, b) * s.grav < -0.002)) {
      s.y = s.grav === 1 ? b.y0 - h : b.y1 + h; s.vy = s.grav * Math.min(s.vy * s.grav, -1); return true; }
    return false; };
  // the slopes made of thorns (363, 364, 366, 367 and 1717, 1718, 1723, 1724, which reach about 1 less far: Stalemate Redux 37398911, a mini ship dead at 13.68, alive at 14.16 (11458), a wave alive at 9.66 (6672), all 1:2) are hazards, nobody rides them: once his box is in the slope's rectangle a player whose middle is over (or
  // under) one dies when his feet (head) come within 5.85 of the face under his middle (1:2), 9.4 (2:1; 45 degrees between them, a guess). Measured in GD: a ship 20.73 over a 1:2 face dead, 20.91
  // alive (Erebus 31462941, 14638 and 14666), a mini UFO 14.79 dead (Sakupen Hell 23262780, 9367, 9403), 14.91 alive (4259126), a mini ship with .13 of its box in
  // (Sakupen Hell, 7606), a mini wave diving along a 2:1 one at 11.34, 4.7 past its high end and not before (10409), alive all along one at 13.5 (3932),
  // and a wave rising along a rising 45-degree one at 12.057, dead once its box is 1.1 in the rectangle, alive .06 in; falling along a falling one at 12.059 it lives
  // (Cataclysm 3979721, 16528 and 15733: two hundredths decide, so this one may be something else). GDLM_SPIKYSLOPE=0 = slopes like any other
  const SPIKYSLOPE = ENV.GDLM_SPIKYSLOPE !== "0", SPIKY = new Set([363, 364, 366, 367, 1717, 1718, 1723, 1724]);
  // GD looks at the hazards last, once the portals of the tick are through: a wave made UFO beside a spike dies of it the same tick with the UFO's box (Bloodbath 10565740 in GD,
  // 2026-12-28, 11131: the spike comes before the portal in the level). GDLM_HAZLAST=0 = with the old mode's box
  // a flyer standing on a block with another one lower over it than it is tall stays on the floor (a mini UFO in a gap of 16: Supreme Lab 126113673 in GD, 2026-12-28, 5826-5839,
  // and a mini ship: Stalemate Redux, 10950). Upside down UNMEASURED. GDLM_FLYFLOOR=0 = the ceiling pushes it into the floor
  const LIFTSQUEEZE = ENV.GDLM_LIFTSQUEEZE !== "0";
  const PUSHFOOT = ENV.GDLM_PUSHFOOT !== "0";
  // ... and from below its flat underside is a wall as a block's is: a cube that comes up against it dies there (Discord #1 89521875 in GD, 2026-12-29, 20157: 4.3 under the slope's box,
  // the simulation set it on top, 44 higher). GDLM_PUSHUNDER=0 = pushed up from there too
  const PUSHUNDER = ENV.GDLM_PUSHUNDER !== "0";
  const pushedUp = (s, b) => SLOPEPUSH && !((b.up < 0 || PUSHFOOT) && s.x < b.x0) && !((b.up > 0 || PUSHFOOT) && s.x > b.x1) && !(PUSHUNDER && s.y < b.y0);
  // a spider pad that takes a spider whose button is down (spent long before) lets that hold turn him once more at his next landing out of the air (CHAOTIC 151677971 in GD, 2026-12-29: pad 22188, off the
  // ledge 22307, down 22338, turned 22339); a hold spent by anything else does not (43 landings in the recorded plays), nor with another pad on the way (a pink one: Force #3 110772842, 11431-11600). ONE sighting. GDLM_PADAGAIN=0 = it stays spent
  const PADAGAIN = ENV.GDLM_PADAGAIN !== "0", padAgain = (s) => { if (s.padG === undefined || s.mode !== "spider" || !s.grounded) return false; const air = s.tick - s.padG; s.padG = s.tick; if (!PADAGAIN || air < 4) return false; s.padG = undefined; s.hDead = false; return s.ring = true; };
  const SPIDERHELD = ENV.GDLM_SPIDERHELD !== "0", spiderHeld = (s, inp) => SPIDERHELD && inp.held && s.buffered && !s.hDead;
  const ORBLEFT = ENV.GDLM_ORBLEFT !== "0";
  const SPIDERFAR = ENV.GDLM_SPIDERFAR !== "0";
  const SPIDERFAR3 = ENV.GDLM_SPIDERFAR3 !== "0";
  // the upside-down swing too: a slope drawn twice at one spot took hold of it again on the tick it was thrown off (TurnOmori 151247337 in GD, 2026-12-28, 1951: -6.906). GDLM_SWINGTHROWN=0 = held
  const SWINGTHROWN = ENV.GDLM_SWINGTHROWN !== "0" ? "swing" : "-";
  // what stands at a teleport orb's target is met in the tick after the press, not one later (oSiriS 147921736 in GD, 2026-12-28, 1449: a gravity portal and a pad). GDLM_TPORBNOW=0 = one later
  const TPORBNOW = ENV.GDLM_TPORBNOW !== "0";
  const orbLand = (s, b, y) => b.d.act === "spider" && SPIDERFROM || b.d.act === "tport" && TPORBNOW ? s.y : y;
  const orbObjs = (w, s, sp, b, objs) => b.d.act === "tport" && TPORBNOW ? stepObjs(w, s, sp) : objs;
  // an upside-down swing coming down onto a rising floor slope glides up it as the ship let go does, 2 at first and 0.086 more a tick, not dead (TurnOmori 151247337 in GD,
  // 2026-12-28, 1960-2005), and is thrown off its top at 6.906; faster than 6.4 it gains speed past its cap of 8 (9.056, 2031). A mini one UNMEASURED. GDLM_SWINGFLOOR=0 = dead
  const SWINGFLOOR = ENV.GDLM_SWINGFLOOR !== "0" ? "swing" : "-";
  // a mini cube at the top end of a rising slope that nothing sloped carries on from: held on the tip's level once it is a unit deep, as the full-size one, and not caught by the
  // line while still rising over it (Vertical Collab 2 152895958 in GD, 2026-12-28, 4504-4511). GDLM_MINITIP=0 = on the line
  const MINITIP = ENV.GDLM_MINITIP !== "0";
  // a cube walking into the tall side of a falling slope, its feet deeper under the top than a landing reaches, dies as its small box meets that side (Vertical Collab 2 152895958
  // in GD, 2026-12-28, 9905: 15 under). GDLM_SLOPESIDE=0 = it walks on and is set on top once it is 17 under or less
  // the flat underside of a floor slope is a wall for the small box of a cube that rises into it past the slope's high end too, where the line no longer holds him (Power #5 76421638 in GD,
  // 2026-12-29, 14495: 0.45 in, alive 0.7 short of it). ONE sighting. GDLM_SLOPEHEAD=0 = through it
  const SLOPEHEAD = ENV.GDLM_SLOPEHEAD !== "0";
  // the upright back of a falling slope is a wall for the others too, as it is for the cube: dead as the inner box reaches it (Gauntlet of Water #3 81764520 in GD, 2027-01-01, 24020: a spider on a thin plate,
  // 30 under a 2:1 slope's top, dead at 40704.3 + 4.5 over its back at 40708; the sim walked in and was lifted on top). Spider: ONE sighting, the other modes by the same rule. GDLM_SLOPEBACK=0 = walked through
  // ... not one that dashes along a row of peaks (Rever Au Fond 108855943 in GD, 2027-01-01, 11024-11030: a mini ball 0.9 into the back of the slope that falls ahead, every second tick). GDLM_DASHBACK=0 = dead
  // ... and for one upside down, under a roof flush with the peak (Plasma Pulse Finale 38655495 in GD, 2027-01-02, play 379, 19279: a mini spider, 8.1 under the peak, dead at 4.24 from the back, alive at 5.28;
  // GD names no object). Spider: ONE sighting, the other modes by the same rule. GDLM_SLOPEBACKUD=0 = walked through
  const SLOPEBACKUD = ENV.GDLM_SLOPEBACKUD !== "0";
  const DASHBACK = ENV.GDLM_DASHBACK !== "0";
  const SLOPEBACK = ENV.GDLM_SLOPEBACK !== "0", slopeBack = (s, m, b) => SLOPEBACK && !(DASHBACK && s.dashing) && m !== "wave" && m !== "cube" && (s.grav === 1 || SLOPEBACKUD) && !b.ceil && b.up < 0 && !s.onSlope && s.x < b.x0 && !(s.hArm > 0) && ov(s.x - 4.5, s.x + 4.5, s.y - 4.5, s.y + 4.5, b) && (s.why = "slope", s.killer = b.o, s.dead = true);
  const headMet = (s, b, h, m, sp, objs, px0, py0) => FLIPHEAD && touching(s, b) && flipHead(s, b, h, m, sp, objs, px0, py0) || slopeBack(s, m, b);   // an upside-down player at a floor slope: its line with his head, then its upright back
  const slopeHead = (s, m, b) => SLOPEHEAD && m === "cube" && s.grav === 1 && !b.ceil && b.up > 0 && s.vy > 0 && s.y < b.y0 && s.x < b.x1 && ov(s.x - 4.5, s.x + 4.5, s.y - 4.5, s.y + 4.5, b) && (s.why = "slope", s.killer = b.o, s.dead = true);
  const SLOPESIDE = ENV.GDLM_SLOPESIDE !== "0";
  const SHIPPULL = ENV.GDLM_SHIPPULL !== "0";
  const LIFTBIG = ENV.GDLM_LIFTBIG === "0";
  // ... and only while it goes up out of the block or level; one that sinks into it, head first, dies (Demon #4 27728679 in GD, 2026-12-29, 7564: a mini one 1.64 under the top at -4.216; the ones set on it
  // go 6.4 and 1.3: 27448202, 21919, 112995381, 6703). GDLM_LIFTUP=0 = set on it too
  const LIFTUP = ENV.GDLM_LIFTUP !== "0";
  const FLYFLOOR = ENV.GDLM_FLYFLOOR !== "0";
  // a flyer and a block (stepOne's loop over the solids; out here for its size)
  const SQUEEZEHOLD = ENV.GDLM_SQUEEZEHOLD !== "0";
  const UDSHIPCARRY = ENV.GDLM_UDSHIPCARRY !== "0";
  // ... a block that begins up to 2 short of the slope's end as well (Water #3 81764520 in GD, 2027-01-01, 34070: a thin one 0.5 short; the mini ship rode 3 ticks more, to 9 over the top). So too going down a ceiling slope (34393, the same kind of block). GDLM_SHIPNEAREND=0 = it lifts him
  const SHIPNEAREND = ENV.GDLM_SHIPNEAREND === "0" ? 0.5 : 2;
  // a flyer pressed to a ceiling that moves away from it goes with it, at 4 times its step a tick, not from 0 again (The Golden 60978746 in GD, 2026-12-28, ticks 4338-4366: a mini
  // ship at 0.25 under blocks rising 0.0625 a tick, held and let go; upside down over sinking ones -0.25, 4608), and one
  // that takes off slower than its rising floor has the floor's speed (4683; 28200611, 5284-5414: a ship and a UFO at 1.000 on blocks rising 0.25). Ship MEASURED; UFO and swing by the same rule. GDLM_CEILAWAY=0 = 0
  const CEILAWAY = ENV.GDLM_CEILAWAY !== "0";
  let awayB = null;   // the block of this very step, for a gravity portal met in it: he stands on that block at once, as he does when he grows (GROWSTAND) (the same play, 5066). Emptied as each step begins
  const awayStand = (s, p) => { if (awayB && s.act === p.d.name) { s.vy = 0; s.grounded = true; } };
  const ceilAway = (w, s, b) => { if (!CEILAWAY || !b.dyn || !b.ty) return 0; const r = blockRise(w, s, b); return r * s.grav > 0.001 ? (awayB = b, 4 * r) : 0; };
  const FLYFROM = ENV.GDLM_FLYFROM !== "0";
  // a full-size ship going along a 2:1 slope that meets an upright post inside the slope's far end is set on the post's end at once, however deep, and thrown the tick after with the
  // slope's launch: up a floor slope (Artificial level 139168426 in GD, 2026-12-29, 11297: 8.8 up, 9.798), upside down along a ceiling slope that comes down (11649: 11.6 down, -9.798).
  // A mini one on a 1:2 slope is not (SLOPEPOST). GDLM_SHIPPOST=0 = past it
  const SHIPPOST = ENV.GDLM_SHIPPOST !== "0";
  // level with the slope's top as well (Death #2 43923301 in GD, 2026-12-29, 3904: 12.9 up). GDLM_POSTLEVEL=0 = only one that ends inside the slope
  // a UFO the right way up that slides down a 2:1 ceiling slope is set under the post at its low end the same way, and thrown down the tick after (the same play, 5291: 16.6 down, -5.827).
  // GDLM_UFOPOST=0 = past it (2 = a ship too, under test)
  const UFOPOST = +(ENV.GDLM_UFOPOST === undefined ? 1 : ENV.GDLM_UFOPOST);
  const POSTLEVEL = ENV.GDLM_POSTLEVEL === "0" ? 0 : 0.5;
  // upside down on a floor slope any block whose top is up to 6 over its lower edge lifts it, its speed kept, also one an area move holds (the same play, 11603: 1.4, 11614: 5.4,
  // 11689: 3.3; not at 6.5, 11688). GDLM_SLOPELIFT=0 = only one a move trigger moved
  const SLOPELIFT = ENV.GDLM_SLOPELIFT !== "0", slopeLift = (s, m) => SLOPELIFT && m === "ship" && s.grav === -1 && !s.mini && s.cslXe > 0 && s.cslY0 < 0;
  function shipPost(s, b, h, m, objs) {
    if (!SHIPPOST || m !== "ship" && !(UFOPOST && m === "ufo" && s.grav === 1 && s.cslXe !== undefined) || s.mini || !s.slT || s.bpT !== undefined || s.x >= b.x0 || b.x1 - b.x0 >= 5 || b.oneway) return false;
    const g = s.grav;
    if (g === 1 && s.cslXe !== undefined && (m === "ufo" ? UFOPOST : UFOPOST === 2)) {
      for (const q of objs) if (q.kind === "slope" && q.ceil && q.down > 0 && q.rise > 1.9 && b.x0 > q.x0 && b.x0 < q.x1 && b.x1 <= q.x1 + 0.5 && Math.abs(q.x1 - s.cslXe) < 0.01 && b.y0 > q.y0 - POSTLEVEL && (UFOPOST === 3 || b.y0 < q.y0 + 6) && s.y + h > b.y0 && s.y < b.y0 + 30) {
        s.y = b.y0 - h; s.vy = 0; s.bpT = s.tick; s.bpV = -launchOff(q.rise, SPEEDS[s.sp], s.slT + 1, m); return true; }
      if (m === "ufo") return false; }
    for (const q of objs) { if (q.kind !== "slope" || q.rise < 1.9 || !(b.x0 > q.x0 && b.x0 < q.x1 && b.x1 <= q.x1 + 0.5)) continue;
      if (g === 1 ? q.ceil || !(q.up > 0) || s.slopeI !== q.i || !(b.y1 < q.y1 + POSTLEVEL && s.y - h < b.y1) : !q.ceil || !(q.down > 0) || s.cslXe !== q.x1 || !(b.y0 > q.y0 - POSTLEVEL && s.y + h > b.y0)) continue;
      s.y = g === 1 ? b.y1 + h : b.y0 - h; s.vy = 0; s.grounded = true; standOn(s, b); s.bpT = s.tick; s.bpV = g * launchOff(q.rise, SPEEDS[s.sp], s.slT + 1, "ship"); return true; }
    return false; }
  // an upside-down ship that a ceiling slope carries down is taken through a platform under it: not held on its top, not killed inside it (Halloween #1 75243812 in GD, 2026-12-26,
  // 8094-8110: player 2, mini, through a 14 high slab that moves along with him, then set under it when 12.4 deep, not at 14.5, and thrown the tick after, -2.647). GDLM_SLABTHROUGH=0 = held, then killed (2 = still blocks too, under test)
  const SLABTHROUGH = +(ENV.GDLM_SLABTHROUGH === undefined ? 1 : ENV.GDLM_SLABTHROUGH);
  const slabThrough = (s, b, m) => SLABTHROUGH && m === "ship" && s.grav === -1 && s.cslXe > 0 && s.cslY0 > 0 && s.cslRise > 0 && (b.dyn || SLABTHROUGH === 2) && b.y0 < s.y;
  // a full-size flyer that comes down on a block just where a 1:2 slope of thorns goes down from that block's corner, his middle already past the corner, stands on the thorns: dead (Sakupen Egg 58002670 in GD,
  // 2026-12-30, 6254: an upside-down ship, 0.09 of its box over the block; 21.5 over the thorns' line, where flying by one lives at 20.9). And the mirror, up against a block's underside where a ceiling of thorns climbs away from its corner (6700 on its next route: 0.13 of the box under the block). GDLM_THORNEDGE=0 = he stands there
  // a mini spider hanging upside down goes along a ceiling slope like a full-size one, half / cos(angle) under its line, held level till the line reaches it (Force #3 110772842 in GD, 2026-12-30,
  // 12905-12930 and 13010-13034: 9.06 under a falling 1:2 one; the sim had it 6.54 lower). GDLM_MINISPIDER=0 = the old way
  const MINISPIDER = ENV.GDLM_MINISPIDER !== "0";
  const THORNEDGE = ENV.GDLM_THORNEDGE !== "0";
  function thornEdge(s, b, objs, up) {
    if (!THORNEDGE || s.mini) return false;
    for (const q of objs) if (q.kind === "slope" && !!q.ceil === !!up && SPIKY.has(q.o.id) && q.rise < 0.6 && Math.abs(up ? q.y0 - b.y0 : q.y1 - b.y1) < 0.5 && s.x > q.x0 && s.x < q.x1 && Math.abs((up ? q.down : q.up) < 0 ? q.x0 - b.x1 : q.x1 - b.x0) < 0.5) { s.dead = true; s.why = "slope"; s.killer = q.o; return true; }
    return false; }
  // a UFO that dashes down over a block's end, its contact point past the high end of a slope that falls from there, is the slope's, as the cube that falls there: the block does not hold it
  // (Rever Au Fond 108855943 in GD, 2027-01-01, 3407-3409: 2.0 under the block's top, then down the 45-degree line; ours stood on the block), and where he slides from one falling slope onto the next (3422). ONE play; ship and swing UNMEASURED. GDLM_DASHDOWN=0 = it lands on the block
  // ... and let go on that slope he goes on down it (the same play, 3410-3430: 1.95 a tick on the line; ours fell free over it from 0). GDLM_DASHDOWNON=0 = from 0
  const DASHDOWNON = ENV.GDLM_DASHDOWNON !== "0", dashDownOn = (s, m) => DASHDOWNON && m === "ufo" && s.grav === 1 && s.onSlope && s.slopeRise < 0 && s.grounded;
  const DASHDOWN = ENV.GDLM_DASHDOWN !== "0", dashDown = (s, b, h, m, objs) => DASHDOWN && m === "ufo" && (s.dashing ? s.vy < 0 : (s.dnS || s.x - s.dnX < 9) && s.vy <= 0) && s.grav === 1 && s.x > b.x1 && objs.some(q => q.kind === "slope" && !q.ceil && q.up < 0 && Math.abs(q.x0 - b.x1) < 0.5 && Math.abs(q.y1 - b.y1) < 0.5 && s.x - h * Math.tan(Math.atan(q.rise) / 2) > q.x0);
  // a flyer a teleport has put with its head (upside down: its feet) deep in a block is set under it when it was clear of it where it came from: the reach of 6 holds from there too (Slaughterhouse 27690100 in GD,
  // 2027-01-02, 8300: a ship out at 235, a roof at 240: 225.000 at 0 in the same tick; ours flew on through it at 235). ONE sighting, the ship's. GDLM_TPROOF=0 = only from the exit
  const TPROOF = ENV.GDLM_TPROOF !== "0", tpRoof = s => TPROOF && s.tpAt === s.tick;
  // a swing is set on a block (or under one) from as deep as a cube is, 10 and not the ship's 6 (Happy Land 151163186 in GD, 2027-01-02, 6058: 9.09 under the top of a thin slab,
  // put on it, into a spike). Not with its head (Deep 152343286.run14, 7843: 9.62 into the underside of a block, flew on), nor upside down with its feet on a slope's line (110398067, 2024: 7.3 in), and a block GD had met before that one does not lift it on. ONE sighting. GDLM_SWINGSNAP=0 = 6
  const SWINGSNAP = ENV.GDLM_SWINGSNAP !== "0", flySnap = (m, s, g) => SWINGSNAP && m === "swing" && s.grav === 1 && g === 1 && !s.mini ? 10 : C.FLY_SNAP; let swB = null, swT = 0;
  function flySolid(w, s, b, h, m, objs, body, wasSlope) {
    if (!touching(s, b) || dashDown(s, b, h, m, objs) || shipPost(s, b, h, m, objs) || UFOBEHIND && m === "ufo" && s.grav === -1 && !b.oneway && slopeCovers(objs, b, s, m, h) || m === "ufo" && (wasSlope && ufoOffBlock(s, b, h, objs) || dnLines(s, b))) return;
    if (slabThrough(s, b, m)) { if (s.y + h - b.y0 < 13.5 && s.slT) { s.y = b.y0 - h; s.vy = 0; s.bpT = s.tick; s.bpV = -launchOff(s.cslRise, SPEEDS[s.sp], s.slT + 1, m); } return; }
    if (s.cslXe !== undefined && m === "ship" && Math.abs(b.y0 - s.cslY0) < 0.5 && (s.cslXe >= 0 ? b.x0 - s.cslXe < 0.5 && b.x0 - s.cslXe > -SHIPNEAREND : Math.abs(b.x1 + s.cslXe) < 0.5)) return;
    // ... and the mirror: an upside-down one going up a floor slope is held by the slope to its end, the block level with it does not lift him there (Sonic Wave 26681070 in GD,
    // 2026-12-27, ticks 4703-4709: on up the line to 9 over its top, then thrown after 13 ticks; the sim had him on the block 4.4 too soon). A full-size UFO IS lifted (137210453, ticks 7716 and 7733). GDLM_UDSHIPCARRY=0 = the ship too
    if (UDSHIPCARRY && m === "ship" && s.grav === -1 && s.cslXe > 0 && Math.abs(b.y1 + s.cslY0) < 0.5 && b.x0 - s.cslXe < 0.5 && b.x0 - s.cslXe > -SHIPNEAREND) return;
    // ... and so for a ship going up a floor slope to the block that carries on from its high end (Geometrical Dominator in GD, tick 6114)
    if (wasSlope && climbsPast(m, s, b, objs)) return;
    if (FLYONEWAY && (m === "ufo" || PASSFLY && b.o.props && b.o.props["134"] === "1") && b.oneway && s.vy * s.grav > 0) return;
    // (from where he had moved to, if a slope over him has pushed him down into it since: The Golden 60978746 in GD, 2026-12-27, tick 3438, a mini UFO between a small block and a
    // ceiling slope that comes down on it, 6.4 deep and still held by the block until his box is off its end. GDLM_SQUEEZEHOLD=0 = let through)
    // the reach of 6 holds where he was before the tick's move as well, as the cube's does (214523 in GD, 2026-12-26, tick 10594, two plays: a UFO 5.8 under a block's top, 6.3 after
    // the move, stands on it). GDLM_FLYFROM=0 = only after the move
    if (s.vy <= 0 && (SQUEEZEHOLD && s.cslXe !== undefined && s.grav === 1 ? Math.max(s.y, movedY) : FLYFROM && (s.grav === 1 || tpRoof(s)) && s.prev ? Math.max(s.y, s.prev[1]) : s.y) - h >= b.y1 - flySnap(m, s, 1)) { if (m === "swing" && SWINGSNAP) { if (swB && swT === s.tick && swB.s === s && bySec(swB.b, b) > 0) return; swB = { s, b }; swT = s.tick; } if (thinPost(b, body) || thornEdge(s, b, objs) || postSlope(s, b, h, m, objs) || m === "swing" && ballFoot(s, b, objs, h)) return; s.y = b.y1 + h; s.vy = s.grav === -1 ? ceilAway(w, s, b) : 0; s.grounded = s.grav === 1; if (s.grounded) standOn(s, b); return; }
    if (s.vy >= 0 && (FLYFROM && (s.grav === -1 || tpRoof(s)) && s.prev ? Math.min(s.y, s.prev[1]) : s.y) + h <= b.y0 + flySnap(m, s, -1)) { if (FLYFLOOR && s.grounded && s.grav === 1 || hungUnder(s, b, h, m, objs) || headPost(s, b, objs) || thornEdge(s, b, objs, true)) return; s.y = b.y0 - h; s.vy = s.grav === 1 ? ceilAway(w, s, b) : 0; s.grounded = s.grav === -1; if (s.grounded) standOn(s, b); return; }
    // a flyer going UP into a block's side with its feet just under the top is set on the top and flies on at its speed (the same run,
    // tick 18160: a mini UFO rising at 1.784 meets a platform 1.9 over its feet: up on it, still 1.784). Moved blocks only: still ones do not (Clubstep 15770, ToE 14224, Dominator 6114). GDLM_RISESNAP=0 = no lift
    // a ceiling coming down on a flyer that already falls away from it pushes it down and sends it off at 1 at least (Fingerdash in
    // GD, probe play 2026-12-24, tick 18067: a mini UFO's head on a platform sinking 0.1 a tick, set 9 under it, vy -0.1 -> -1.000).
    // Only blocks a trigger moved (a still one leaves the player alone: Polargeist, tick 9000). MEASURED for the UFO; ship and swing by the same rule. GDLM_CEILPUSH=0 = it falls on by itself
    if ((b.dyn && b.ty || slopeLift(s, m)) && !b.oneway && flyMoved(w, s, b, h)) return;
    const i = C.INNER / 2;
    // a flipped UFO whose kill box meets a block with its centre within half that box of the block's top is set on
    // the top, not killed: the auto lab's v10 probe log, tick 807, a flipped mini UFO 2.2 under a block's top going
    // into its side is lifted 11.3 onto it (vy 0) and lives. ONE sample (which modes, sizes and faces is open).
    // GDLM_FLY_LIFT=old = it dies.
    // ... only to 2.4 under it (a mini one 2.2 under is, full-size ones 0.6 under are: 27448202, 21919); 2.6 under he dies (WORLDWIDE 145352194 in GD, 2026-12-28, 5978: no object named, squeezed). GDLM_LIFTBIG=0 = set on it too
    if (m === "ufo" && s.grav === -1 && (LIFTBIG || s.y >= b.y1 - 2.4) && !(LIFTUP && s.vy < 0) && ENV.GDLM_FLY_LIFT !== "old" && !b.oneway && s.y < b.y1 && s.y >= b.y1 - i &&
        ov(s.x - i, s.x + i, s.y - i, s.y + i, b)) { s.y = b.y1 + h; s.vy = 0; s.grounded = false;
      // no room for him over it: squeezed (Bloodbath 10565740 in GD, 21820: a gap of 30, full size, dead with no object named). GDLM_LIFTSQUEEZE=0 = he fits
      if (LIFTSQUEEZE) for (const q of objs) if (q.kind === "solid" && !q.oneway && q.y0 > b.y1 && q.y0 <= s.y + h + 0.01 && q.x0 < s.x + h && q.x1 > s.x - h) { s.dead = true; s.why = "squeezed"; s.killer = q.o; break; }
      return; }
    if (FLYCORNER && s.mini && s.vy * s.grav > 0 && (s.grav === 1 ? s.y - h >= b.y1 - C.FLY_SNAP : s.y + h <= b.y0 + C.FLY_SNAP)) return;
    if (!b.oneway && ov(s.x - i, s.x + i, s.y - i, s.y + i, b)) { s.dead = true; s.why = "block"; s.killer = b.o; }
  }
  // a mini flyer rising past the corner of a block with its feet within 6 of the top does not die in it, as a mini cube (MINIINNER): Strange #3 99230232 in GD, 7534, a UFO 4.8 under the top of a
  // platform that sinks 0.025 a tick. ONE sighting. GDLM_FLYCORNER=0 = it dies
  const FLYCORNER = ENV.GDLM_FLYCORNER !== "0";
  // a wave over a 45-degree peak and down along the far side dies once its box is clear of the peak if it is less than 8 over the falling line (Supreme Lab 126113673 in GD, 2026-12-28,
  // 21382: 7.61, and Stalemate Redux 37398911, 5136: 7.58; 8.5 and more lives, 5 plays); one lying on the line lives as well (WAVEPARALLEL). Other steepnesses and a mini one UNMEASURED. GDLM_WAVEPEAK=0 = it flies on
  // the cut: 8.061 dies, 8.084 lives (GRIEF 149992717 in GD, 2026-12-28, ticks 582 and 581, a slope that comes slowly nearer). GDLM_PEAKCUT=8 = the old guess
  const WAVEPEAK = ENV.GDLM_WAVEPEAK !== "0", PEAKCUT = +(ENV.GDLM_PEAKCUT || 8.07);
  function wavePeak(s, b) {
    if (!WAVEPEAK || b.ceil || b.up >= 0 || s.mini || s.vy >= 0 || s.dArm > 0 || Math.abs(b.rise - 1) > 0.05 || s.x - 5 < b.x0 || s.x > b.x1) return false;
    const d = s.y - b.y1 + b.rise * (s.x - b.x0); if (d < 5.2 || d > PEAKCUT) return false;
    s.dead = true; s.why = "slope"; s.killer = b.o; return true; }
  // an upside-down cube run down a ceiling slope onto the block that carries on level from its low end stays on it, no throw (a mini one: Future demoness 9229228 in GD, 2026-12-28,
  // 12127: vy 0.216 where the sim had -6.480). GDLM_UDSTAY=0 = thrown all the same
  // ... unless his middle is past the slope's end already on that tick: thrown (Artificial Ascent 27122654 in GD, 7741: 0.68 past, vy -6.006; Future demoness 1.39 before).
  // GDLM_UDPASTEND=0 = he stays
  const UDPASTEND = ENV.GDLM_UDPASTEND !== "0";
  const UDSTAY = ENV.GDLM_UDSTAY === undefined ? 1 : +ENV.GDLM_UDSTAY;
  const udStay = (s, b, objs) => UDSTAY > 0 && (s.mini || UDSTAY === 2) && b.down > 0 && !(UDPASTEND && s.x > b.x1) && objs.some(o => o.kind === "solid" && !o.oneway && Math.abs(o.x0 - b.x1) < 0.5 && Math.abs(o.y0 - b.y0) < 0.5);
  const HAZLAST = ENV.GDLM_HAZLAST !== "0";
  // a spike that meets a spider where it stands on the very tick of its press kills it: the teleport comes too late (Crimson Planet 45866767 in GD, 2026-12-29, 10244). A block there is
  // still spared (152430888, 10304). GDLM_SPIKEFIRST=0 = the teleport saves it from both
  const SPIKEFIRST = ENV.GDLM_SPIKEFIRST !== "0";
  // ... a saw too (Power #1 91791295 in GD, 2026-12-29, 7832, player 2). GDLM_SAWFIRST=0 = the teleport saves him from a saw
  const SAWFIRST = ENV.GDLM_SAWFIRST !== "0";
  const spikeFirst = (w, s, objs, y0) => { if (!SPIKEFIRST) return false; const y = s.y; s.y = y0; for (const b of objs) if (b.kind === "hazard" && (b.r ? SAWFIRST && touching(s, b) && sawMet(w, s, b) : touching(s, b) && (!b.obb || obbHit2(b, s.x, s.y, halfOf(s), s.rot)))) { s.dead = true; s.why = b.r ? "saw" : "spike"; s.killer = b.o; return true; } s.y = y; return false; };
  // ... and so does a wall he runs into on that tick, met by his own inner box, 0.9 of the cube's 9 (Mystery #4 56026863 in GD, 2026-12-29, 9096: 12626.19 before a face at 12630, dead by no
  // object; the block spared in 152430888 was 4.38 away). GDLM_WALLFIRST=0 = the teleport saves him
  const WALLFIRST = ENV.GDLM_WALLFIRST !== "0";
  const wallFirst = (s, objs, y0) => { if (!WALLFIRST) return false; const k = C.INNER * 0.45; for (const b of objs) if (b.kind === "solid" && !b.oneway && ov(s.x - k, s.x + k, y0 - k, y0 + k, b)) { s.y = y0; s.dead = true; s.why = "block"; s.killer = b.o; return true; } return false; };
  const hazLast = (s, rest) => { if (HAZLAST) for (const b of rest) if (b.kind === "hazard" && !b.r && touching(s, b) && (!b.obb || obbHit2(b, s.x, s.y, halfOf(s), s.rot))) { s.dead = true; s.why = "spike"; s.killer = b.o; return; } };
  // a wave flying along a 45-degree one dies as near to 1717 and its kind as to the older ones: GRIEF 149992717 in GD, 2026-12-28, 1413: 11.72 from the face, dead once its box is over
  // 0.94 in the rectangle (still alive there; Cataclysm's died 1.1 in). GDLM_SPIKYWAVE=0 = 1.3 nearer, 0.5 in
  const SPIKYWAVE = ENV.GDLM_SPIKYWAVE !== "0";
  // a blue orb taken on a rising floor slope steeper than he then falls up: the slope goes on pushing him up its line to its end, and throws him on the first tick, as one who
  // leaves it (Crimson Planet 45866767 in GD, 2026-12-28, 7514-7519: a cube on a 2:1 slope at 3x, 8 ticks on it, vy 4.492 -> 6.312 = the launch's 0.4 floor, y on the line for four
  // more ticks; the sim let go of the line and he died in the slope). Mini and other modes UNMEASURED. GDLM_BLUESLOPE=0 = lets go
  const BLUESLOPE = ENV.GDLM_BLUESLOPE !== "0";
  const flipLift = (s, b, h) => {
    if (s.flS === undefined || !(s.pin > 0) || s.grav !== -1 || s.mode !== "cube" || b.ceil || !(b.up > 0)) return false;
    const top = slopeTop(b, s.x, undefined, h); if (top === null || s.y - h >= top || s.y - h < top - 17) return false;
    s.y = top + h; s.pin = 2; if (s.flS >= 0) { s.vy = Math.max(s.vy, launchOff(b.rise, SPEEDS[s.sp], s.flS, "cube")); s.flS = -1; }
    return true;
  };
  // the 45-degree ones for all but the wave: the reach over the 1:2 face, 5.85, and this one are both the box 1.5 into the face (12.88 here), and he is in by 1.06 to 1.24 units before it counts: an upside-down cube over
  // the peak of two dies at 25.9 over the second's line, 2.01 in, alive 1.06 in at 25.8 (GRIEF 149992717 in GD, 2026-12-29, 11321-11322); dead at 27.46, 1.24 in (GRIEF again, 11552); alive at 27.88, 15.7 in (60978746, 6207). GDLM_SPIKY45=0 = 7.04
  const SPIKY45 = ENV.GDLM_SPIKY45 !== "0";
  // the 2:1 ones reach further still: an upside-down mini UFO dead at 24.11 over the face, alive at 24.51 (GRIEF, 2026-12-29, 18743), a full-size ship alive at 39.0 (18053), a mini ship alive at
  // 24.37 (25449475, 4851). ONE death seen. GDLM_SPIKY21=0 = 9.4
  const SPIKY21 = ENV.GDLM_SPIKY21 !== "0";
  // ... and a full-size player further than that: an upside-down UFO dead at 37.36 over the face, alive at 38.67 (Sakupen Egg 58002670 in GD, 2026-12-30, 9766), the ship at 39.0 above. ONE death seen. GDLM_SPIKYFULL=0 = 30.25, the mini's reach
  const SPIKYFULL = ENV.GDLM_SPIKYFULL !== "0";
  // ... and a mini wave along a 2:1 one, its own steepness: 11.74 over the line, 3.5 deep, dead (GRIEF 149992717 in GD, 2026-12-29, 12256), 12.44 alive (8335-8340). GDLM_SPIKYMINI=0 = 11.1 at most
  const SPIKYMINI = ENV.GDLM_SPIKYMINI !== "0";
  // a full-size wave over a 1:2 one of the 17xx kind: dead at 9.649 (Thinking Space II 119544028 in GD, 2026-12-31, 13513), alive at 9.66 (Stalemate Redux 37398911, 6673); 9.555 was a hundredth's guess.
  // GDLM_SPIKYDIVE=0 = 9.555
  const SPIKYDIVE = ENV.GDLM_SPIKYDIVE !== "0" ? 1.2 : 1.3;
  const spikySlope = (s, b, h, ym) => {   // ym: where it had moved to before a twin slope or a block of the same spot set it on top
    if (!SPIKYSLOPE || !SPIKY.has(b.o.id)) return flipLift(s, b, h);
    const y = b.ceil ? Math.max(s.y, ym) : Math.min(s.y, ym); if (y - h >= b.y1 - 0.05 || y + h <= b.y0 + 0.05) return false;
    const r = b.rise, L = Math.hypot(1, r), hi = (b.ceil ? b.down > 0 : b.up > 0) ? s.x - b.x0 : b.x1 - s.x, q = b.x1 - b.x0 - hi;   // hi: from the low end of a floor slope, q: from its high end
    if (hi < 0 || q < 5.23 * r / L) return false;
    const d = b.ceil ? b.y1 - r * hi - y : y - b.y0 - r * hi;
    const deep = SPIKYWAVE ? 1 : 0.5, along = s.mode === "wave" && (r > 0.9 && r < 1.1 || SPIKYMINI && s.mini && r > 1.9 && r < 2.1) && (b.ceil ? s.vy > 0 && b.down < 0 && y + h > b.y0 + deep : s.vy < 0 && b.up < 0 && y - h < b.y1 - deep);
    if (SPIKY21 && r > 1.9 && r < 2.1 && s.mode !== "wave") { if (d < 0 || d >= h + (SPIKYFULL && !s.mini ? 23 : 15.25) || y - h > b.y1 - 1.15 || y + h < b.y0 + 1.15) return false; s.dead = true; s.why = "slope"; s.killer = b.o; return true; }
    if (SPIKY45 && r > 0.9 && r < 1.1 && s.mode !== "wave") { if (d < 0 || d >= h + 12.75 * r || y - h > b.y1 - 1.15 || y + h < b.y0 + 1.15) return false; s.dead = true; s.why = "slope"; s.killer = b.o; return true; }
    if (d < 0 || d >= h + 4.67 - (b.o.id > 1000 && !(SPIKYWAVE && along) ? s.mode === "wave" ? SPIKYDIVE : 0.95 : 0) + (along ? r > 1.5 ? 4.4 : 2.43 : 2.37 * r)) return false;
    s.dead = true; s.why = "slope"; s.killer = b.o; return true; };
  // a wave a mode portal has just turned into something else meets the spiked slopes with its new box in that very tick (Yatagarasu 28220417 in GD, 2027-01-02, 6780: a mini ball 16.5 under the
  // face of a 363 dies as it becomes one; the wave passes). Seen for the ball only. GDLM_THORNMODE=0 = from the next tick on
  const THORNMODE = ENV.GDLM_THORNMODE !== "0";
  const thornMode = (s, objs) => { if (!THORNMODE || s.mode0 !== "wave" || s.mode === "wave") return; const h = halfOf(s); for (const q of objs) if (q.kind === "slope" && SPIKY.has(q.o.id) && spikySlope(s, q, h, s.y)) return; };
  function waveCeil(s, b, WSK) {
    if (s.grav === 1 && waveSide(s, b, false)) return true;
          const d = slopeBottom(b, s.x + 1, 0), d0 = slopeBottom(b, s.x, 0);
          if (d !== null && d0 !== null && waveHeadOn(s, d - d0, true)) {
            // head-on: no sliding; it dies once its kill box is in (grazing a V's tip is survived:
            // Blast Processing's plan, block 166)
            // the whole-box rule under a ceiling slope too (Hellgate 1:34 v16 in GD, probe 2026-12-20: the wave rising into a 45-degree
            // ceiling slope died on step 7478, the whole box's tick; the 1.5 kill box gave 7481). GDLM_WAVECEIL=1.5 = the old box
            const CK = ENV.GDLM_WAVECEIL ? +ENV.GDLM_WAVECEIL : WSK, ki = slopeBottom(b, s.x, CK);
            if (ki !== null && s.y + CK > ki) { s.dead = true; s.why = "slope"; s.killer = b.o; }
            return true;
          }
    return false;
  }
  // a wave over the flat back of a ceiling slope dies as over a block's face (3 from it), not by the cube's 9 x 9 box (76962930 in GD, 2026-12-31, 8552 and 8797: 4.30 and 4.15 over it, alive; the nearest of 8 passages in
  // 240 plays, none dead). GDLM_WAVEOVER=0 = dead under 4.5
  const WAVEOVER = ENV.GDLM_WAVEOVER !== "0";
  function ceilDeep(s, b, h, m, bot) {
          if (WAVEOVER && m === "wave" && s.y >= b.y1 + C.WAVE_FACE_KILL) return;
          const i = C.INNER / 2;
          const px = Math.max(b.x0, Math.min(b.x1, b.down > 0 ? s.x + i : s.x - i));
          const under = b.down > 0 ? b.y1 - (px - b.x0) * b.rise : b.y1 - (b.x1 - px) * b.rise;
          // GD pushes the player out below the line (collidedWithSlopeInternal, a slope whose floor is not on top: clamped to the
          // box's bottom - half its height), not a death, past its upright side (ladder starts lab, Fantasy #1: a falling ball
          // beside a steep turned slope moves down along it). GDLM_SLOPEPUSH=0 = the old kill
          if (SLOPEPUSH && m !== "wave" && !(b.down < 0 && s.x < b.x0) && !(b.down > 0 && s.x > b.x1) && ov(s.x - i, s.x + i, s.y - i, s.y + i, b) && s.y + i > under) {
            s.y = Math.max(bot, b.y0) - h; if (s.vy > 0) s.vy = 0; return;
          }
          if (ov(s.x - i, s.x + i, s.y - i, s.y + i, b) && s.y + i > under) { if (HSLOPE && s.hArm > 0 && (m === "cube" || m === "robot" || m === "spider")) return; s.dead = true; s.why = "slope"; s.killer = b.o; }
  }
  function flipDive(s, b, WSK) {
    if (ENV.GDLM_WAVESLOPE === "old" || !(s.vy < 0) || s.dArm > 0 || !touching(s, b)) return false;
          const u = slopeTop(b, s.x + 1, 0), u0 = slopeTop(b, s.x, 0);
          if (u !== null && u0 !== null && waveHeadOn(s, ENV.GDLM_WAVESURF === "old" ? u - u0 : Math.sign(b.up) * b.rise, false)) {
            const ki = slopeTop(b, s.x, WSK);
            if (ki !== null && s.y - WSK < ki) { s.dead = true; s.why = "slope"; s.killer = b.o; }
          }
          return true;
  }
  // a force block with a RANGE (key 529): its force runs from key 526 to key 527 (0 when missing) along the way it pushes, by where the player's middle is, half the block's longer side
  // each way; and with key 528 (the square one) it pushes away from its own middle (flipped: towards it). ForceBlockGameObject::calculateForceToTarget in the 2.2081 decompile; the range
  // MEASURED (Force #3 110772842 in GD, 2026-12-29, 8682-8721: a mini cube, 2 down to 0 over 172.5: .361 a tick at 52.2 off the middle, .334 at 41.9, to .001), 528 UNMEASURED.
  // GDLM_FORCERANGE=0 = key 149 everywhere
  function forceNow(s, b, P, ang) {
    const F = +P[149] || 0, near = P[529] === "1", rel = P[528] === "1" && b.o.id === 2069; if (ENV.GDLM_FORCERANGE === "0" || (!near && !rel)) return [F, ang];
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, dx = cx - s.x, dy = cy - s.y, r = Math.max(b.x1 - b.x0, b.y1 - b.y0) / 2; if (rel) ang = Math.atan2(dy, dx) + (b.o.flipY ? 0 : Math.PI);
    if (!near) return [F, ang];
    const lo = +P[526] || 0, hi = +P[527] || 0, k = rel ? 1 - Math.hypot(dx, dy) / r : (r + dx * Math.cos(ang) + dy * Math.sin(ang)) / r / 2;
    return [lo + (hi - lo) * Math.max(0, Math.min(1, k)), ang];
  }
  // on the tick a mode portal takes him, a force block of the portal's own 100-unit cell (or an earlier one) is met with the box he had before it: a wave made a ship 10 short of it gets its push a tick later
  // (Society 127323087 in GD, 2027-01-01, 15901: +0.069, the push from 15902 on). GDLM_FORCEOLD=0 = with the new box at once
  const FORCEOLD = ENV.GDLM_FORCEOLD !== "0", forceOld = (s, b) => FORCEOLD && s.mode0 !== undefined && s.mode0 !== s.mode && s.mpC !== undefined && Math.floor(s.mpC / 1e8) === s.tick && cellOf(b) <= s.mpC % 1e8 && !oldBox(s, b);
  function forceBlock(w, s, b) { if (ENV.GDLM_FORCEBLOCK !== "0") { const P = b.o.props || {}, fid = P[530] || "0"; if (s.fTick !== s.tick) { s.fTick = s.tick; s.fIds = ""; } if ((fid === "0" && ENV.GDLM_FORCEID0 !== "old") || s.fIds.indexOf("|" + fid + "|") < 0) { s.fIds += "|" + fid + "|"; const rx = P[131] !== undefined && ENV.GDLM_FORCEROTX !== "old" ? +P[131] : (b.o.rot || 0), [F, ang] = forceNow(s, b, P, (90 - rx) * Math.PI / 180 + (b.o.flipY ? Math.PI : 0)); const gs = FORCEFLY ? 1 : forceShare(s.mode);
        // the ROUND force block (3645) works inside a circle, 15 x its scale + the player's half, and weaker away from its middle.
        // FITTED on one pass only (Dash in GD, knowledge/mains gdruns 22 ticks 2133-2152: a ball at 3x, force 4, scale 1.78: 0.170 a
        // tick at the middle, 0.107 39.7 to the side, nothing from 42.2 away). GDLM_FORCECIRCLE=0 = it does nothing, as before.
        if (b.d.round) {
          const dx = s.x - b.o.x, r = 15 * (+P[128] || +P[32] || 1) + 15;
          if (FORCECIRCLE && Math.hypot(dx, s.y - b.o.y) < r) s.fPend = (s.fPend || 0) + Math.round(F * Math.sin(ang) * gs * 0.0709 * (1 - 0.411 * dx * dx / (r * r)) * 1e5) / 1e5;
        } else s.fPend = (s.fPend || 0) + Math.round(F * Math.sin(ang) * FORCE_DT * gs * 1e5) / 1e5; } } }
  function stepOne(w, s, inp) {
    const newMode = s.mode0 !== undefined && s.mode0 !== s.mode;   // a mode portal took him last tick
    const resized = ORBSIZE0 && (FIRSTSIZE ? s.mode0 !== undefined && !s.mini0 !== !s.mini : s.mini0 !== undefined && s.mini0 !== s.mini);   // a size portal took him last tick
    const flew = FLEWORB && !inp.press && s.mode0 !== s.mode && (s.mode0 === "ship" || s.mode0 === "wave");
    s.mode0 = s.mode; s.mini0 = s.mini;   // the size at the tick's start: portals that tick meet the player at it (PORTAL_SIZE0)
    if (s.dead || s.done) return s;
    // a cube that landed on the ground last tick cannot jump this tick (EXP_LW above)
    // a cube that landed last tick and jumps now on a button held through the landing: GD jumps on this tick and the
    // tick's move uses the full jump speed, no gravity yet (probe logs, 2026-11-26: GDLM 62 at step 11750 and Clubstep at
    // 1110, positions exact to 0.001 that way; a fresh press keeps gravity on its first tick, 39 of 39 jumps exact). This
    // replaces the old "wait a tick after a ground landing" (EXP_LW), which got the held bounce's 104 ticks from the wrong
    // cause. GDLM_LANDJUMP=old gives the old rule back for measuring.
    const landedLast = s.grounded && !s.wasG;
    const freshLand = (FIRSTHOLD && !s.tick) || LJ_OLD && EXP_LW && landedLast && (EXP_LW === "all" || Math.abs(s.y - (s.grav === 1 ? 15 : -1e9)) < 1e-6);
    s.wasG = s.grounded;
    staticBand(w, s);
    offsetBand(w, s);
    const sp = SPEEDS[s.sp], h = halfOf(s), m = s.mode, grav0 = s.grav;
    s.evA = s.act; s.act = "";
    // GD: a press arms both the jump buffer and the orb flag. The buffer stays armed while held
    // (a held cube jumps again on every landing); the orb flag (s.ring) is used up by an orb, a
    // pad, a jump, a ball tap, a UFO flap...: the modes other than cube need a fresh press.
    // A DEAD HOLD (2026-12-03, the demon ladder: The Hell origin, probe run 1642, step 1728): GD's held-button state
    // (m_jumpBuffered, +0x98d) is set only by a press, and a ball's tap, a spider's teleport or a ring taken as a ball /
    // swing / spider clears it. The button stays down but the hold is spent: a cube that lands does not jump, a ship / wave /
    // swing reads it as released, until the button is let go and pressed again (gdsolver upd.hpp, collide.hpp
    // ringJumpWrites, "holdDead"). The game: a ball press held through a cube portal, the upside-down cube landed under a
    // slab and SAT (vy 0) where the sim jumped. GDLM_HOLDDEAD=0 = the old rule.
    // options 165 (2899): controls off = no press, no hold; a button still down when they come back counts as a press
    const rawInp = inp;
    inp = ctlInput(s, inp);
    // a press no longer re-arms the robot's hover by itself: only a jump does (Fingerdash in GD, probe play 2026-12-12, step
    // 12700: a press in the air after an orb gave no hover, the fall went on). GDLM_ROBOT_LJ=old = the press re-arms it
    const spOn = s.grounded || SPIDERCOYOTE && s.og;
    if (inp.press && s.spT === s.tick) { inp = { ...inp, press: false }; s.hDead = true; }
    if (inp.press) { s.ring = !inp.noRing; if (ENV.GDLM_ROBOT_LJ === "old") s.robotLet = false; }
    s.buffered = !!inp.held;
    let lbPrev = 0;   // GD: the button's level on the previous tick (m_jumpBuffered read again in the physics)
    if (LB_GD) { lbPrev = s.lb || 0; s.lb = m === "cube" && inp.held ? 1 : 0; }
    else if (LANDBUF) { if (m !== "cube") s.lb = 0; else if (inp.press && !s.grounded) s.lb = s.vy * s.grav <= 0 ? LANDBUF : LANDRISE; else if (s.lb > 0 && s.lb !== Infinity) s.lb--; }
    // MEASURED 2026-11-26 (the user's Deadlocked attempt, probe log, step 2669): the game takes a blue orb on the tick after
    // the button came up (the straight box first reaches it then), so the orb flag outlives a release by RING_KEEP ticks
    // (likely GD reading the release a tick late for orbs); GDLM_RING_KEEP=0 = the old rule
    if (inp.press) s.ringKeep = RING_KEEP;
    if (!inp.held && s.ring && s.ringKeep > 0 && !waveKept(s, m)) { s.ringKeep--; } else if (!inp.held) { s.ring = false; }
    if (!inp.held) { s.robotLet = true; if (s.dashing) { s.dashing = false; if (!dashDownOn(s, m)) s.vy = 0; } }
    flipSeen(s); if (s.fhArm > 0) s.fhArm--;          // gameplay modifiers' counters (2866, 1813): GD counts them down every tick
    if (s.najArm > 0) s.najArm--;
    if (s.fPend && !FORCECAP) { s.vy += forceOf(s, s.mode); s.fPend = 0; }   // the force block (2069) touched last tick: GD spends the vector a tick later (GLUNGUS probe 2655)
    if (s.dArm > 0) s.dArm--;            // the D block (1755: the wave touches blocks safely) and the H block (1859: head hits
    if (s.hArm > 0) s.hArm--;            // safe in cube / robot / spider), armed the same way; UNCHECKED in the game
    if ((s.najHold || s.najF) && !inp.held) s.najHold = s.najF = false;
    if (s.najHold) { s.buffered = false; s.lb = 0; lbPrev = 0; }   // the dropped press: no jump off the ceiling until the button is let go
    // ...and any other mode reads that dropped hold as let go: a ship that came in on it fell from its first tick (37188385 in GD, 2026-12-25,
    // tick 2173: a cube held with "no auto jump" armed, ship portal; 0.103 down, the sim 0.086 up). GDLM_NAJFLY=0 = the ship still held
    if (NAJFLY && s.najHold && m !== "cube" && inp.held) inp = { ...inp, press: false, held: false };
    const off0 = s.off; fireTriggers(w, s, ROOMS ? rawInp : inp); warpClock(w, s);
    // controls switched off this tick: the button is already up in it (113410989 in GD, 2026-12-25, tick 3137: a held ship fell from the tick
    // the options trigger fired in; the sim flew one tick more). GDLM_CTLNOW=0 = from the next tick
    if (CTLNOW && s.noCtl && !s.noCtlWas && inp.held) { inp = { ...inp, press: false, held: false }; s.buffered = false; s.lb = 0; lbPrev = 0; s.ring = false; }
    // ...and controls that come back on: a button still down counts from that tick (the same play, tick 3230: the held ship was pulled up from
    // the tick its options trigger fired in; the sim fell one tick more). GDLM_CTLBACK=0 = from the next tick
    else if (CTLBACK && s.noCtlWas && !s.noCtl && backHeld(s, rawInp) && !s.hDead) { inp = { ...rawInp, press: true, held: true }; if (s.noCtlWas !== 2) { s.ring = true; s.ringKeep = RING_KEEP; } s.noCtlWas = false; s.buffered = true; if (LB_GD) s.lb = m === "cube" ? 1 : 0; }
    if ((s.hd || 0) !== (w.hd || 0)) w = frameWorld(w, s.hd || 0);   // a 2900 turned the gameplay
    // GD collides with a moving object at the place it had on the frame's first tick (GLUNGUS run 8, 2026-12-17: the probe's
    // watch logs each object's drawn and collision positions; the collision one moves only on ticks 1, 5, 9, ... and is
    // held for the frame's other 3). Here s.tick = game tick - 1, the pose of game tick n is the pose at s.tick n.
    // GDLM_DYNFRAME=1 = on (under test)
    let objs = stepObjs(w, s, sp);
    // STANDING ON A BLOCK A TRIGGER MOVES AWAY, the player goes with it: GD's ship stayed on Geometrical Dominator's
    // sinking blocks at exactly their top + 15, vy 0 (main levels played in GD 2026-12-24, level 19 tick 5832 on, and
    // GLUNGUS runs 9 / 10, 2026-12-17: a UFO on a sinking 467), where the sim's fell after it. GDLM_CARRY=0 = old
    let carried = dashOnto(s, objs, off0, h);
    // ...also on the tick after a mode portal, which takes the "standing" away (Dreams 141079854, ticks 5945-5959: a cube on a block that sinks
    // faster and faster turns into a ship, and the ship stays on it, vy 0). GDLM_CARRYMODE=0 = the new mode falls after it
    if (CARRY && !carried && s.gI !== undefined && (s.grounded || (CARRYMODE && s.vy === 0 && newMode) || carryDash(s))) {
      carried = goWith(s, objs, sp, h);
    }
    // a press activates an orb already being touched; orbs beat a ground jump
    const px0 = s.x, py0 = s.y, rot0 = s.rot;
    // the height a landing is judged from: a spider teleport (its own, or an orb's) starts from where it put the player, not
    // from the floor it left. GDLM 120 picks 2-2-2-2-2 in GD (2026-12-21, tick 33369): the teleport passed a column its box
    // overlapped by 7.6 and went on up into the spike; judged from the old floor, every block of the column caught the
    // spider, down to the lowest. GDLM_SPIDERFROM=old = the old floor
    let landY0 = py0;
    // ...or one touched at the end of the tick before that: GD keeps the touched orbs in a list that
    // carries over a tick (m_touchedRings). Real-game plans: lv9 gets 83 -> 343 blocks and lv15 229 -> 267
    // with it, no level less far. (gdsolver's notes leave the carry-over out for a cube on foot after one
    // custom-level case with a moving red orb; the official levels say otherwise.)
    const pp = s.prev || [px0, py0, rot0];
    let orbNow = false;
    // a wave takes an orb only when it touches one as the button goes down, not on a held button. Crystal #4 (36301959) in GD
    // 2026-12-25: a wave held from tick 9152 on flew through a pink dash orb (1751) from 9188 to 9205 and nothing happened, where the
    // sim dashed at 9195. One case; no main level has an orb a wave meets. The hold itself is not spent: it still works as the next
    // mode's press (Deadlocked 16433, wave -> spider; Geometrical Dominator 19322, -> UFO). GDLM_WAVEBUFFER=1 = the old rule
    // a ship the same: Blissful Anguish (150410719) in GD, held from tick 3280 through a green dash orb from 3362 to 3399, and Golden Haze
    // (151575889), held from 6040 through a black orb from 6049: nothing. No run shows a ship taking one. GDLM_SHIPBUFFER=1 = the old rule
    const flyHold = !inp.press && ((!WAVEBUFFER && s.mode === "wave") || (!SHIPBUFFER && s.mode === "ship"));
    // GD hands a press to the custom rings (the toggle orb, 1594) before all the others (PlayerObject::pushButton, 2.2081). With the
    // level's kA40 off the press is spent there: Dash in GD (2026-12-24, tick 10001), a green dash orb inside a big toggle orb did
    // nothing. With it on (every level made in 2.2) the other orb is taken on the same tick, on a held button after that tick's move
    // (Cosmic Harmony (152755949, 2026-12-25, tick 1308, a blue orb on the same spot) and Dash's full clear in GD (1796071917941, a
    // held button, the dash orb fired)). Three runs. GDLM_CUSTOMFIRST=0 = one orb a press, as listed; =1 = always spent
    const takes = (b) => b.kind === "orb" && !spent(s, b) && takesOrb(w, s, b, resized, px0, py0, rot0, pp);
    if (ORBSEEN) s.seen = seenOrbs(s, objs, takes);
    if (s.ring && !flyHold && !flew) {
      const c = CUSTOMFIRST && objs.find((o) => o.kind === "orb" && o.d.act === "toggle" && takes(o));
      if (c) useOrb(w, s, c);
      // a UFO's press goes on to the other orb with kA40 off as well (75191065 in GD, 2026-12-25, tick 3841: a red orb on the toggle orb's
      // spot threw it at 11.648). MEASURED on that press and on 5083, and on a
      // robot's (8119, a black orb on the spot). Dash's was a cube. GDLM_UFOTOGGLE=0 = spent
      const b = otherOrb(w, s, objs, takes, c);
      // a held button is not spent by it either, and an orb on the same spot takes it after this tick's move, in the collision loop below (Dash,
      // tick 9966: the toggle orb and the dash orb inside it are reached together). GDLM_TOGGLEKEEP=0 = spent
      if (c && !b) { togS = s; togT = s.tick; if (togKeeps(w, s, inp)) s.ring = true; }
      if (b) { orbFresh = !!inp.press; useOrb(w, s, b); if (orbFresh && s.lflip) s.lflip = 2; if (s.orbTurn) flip(s); orbNow = b.d.act !== "toggle"; landY0 = orbLand(s, b, landY0); objs = orbObjs(w, s, sp, b, objs); }
    }
    s.prev = prevOf(s, px0, py0, rot0);
    // Upside-down coyote: walking off a ledge with gravity flipped, GD leaves its on-ground flag set
    // until the fall speed passes 2g (its flipped "is falling" test is bugged), so a fresh press
    // still jumps from mid-air (gdsolver measured it: presses 0-2 ticks after leaving jump, later
    // ones do not). Upright, the flag clears at once.
    // ...but not on the tick an orb took the press (GD: the ring wins; 2026-12-03, Acheron probe run step 776: an upside-down
    // cube on a ceiling pressed on a pink orb went -8.05, the sim's coyote jump overrode the orb's -8.05 with -10.96)
    const coyote = m === "cube" && lateOn(s) && inp.press && !(ORB_WINS && orbNow);
    let noGrav = false;
    if (m === "cube" && !freshLand && (s.grounded || coyote) && (s.buffered || (LB_GD ? (LB_GRACE && lbPrev > 0) : s.lb > 0))) {
      if (!LJ_OLD && heldT(s, inp, landedLast, CUBEHELDT)) noGrav = true;
      // a jump off a rising slope takes a quarter of the slope's launch on top: 0.741 / 0.400 at 1x (45 degrees / 2:1) and 0.921 at 2x
      // (Hexagon Force in GD, 2026-12-24, tick 6345: 12.341) are the first tick's, the launch's 0.4 floor; it grows with the ride as the
      // ball's does (below, measured). 0.5x: HALFJUMP. GDLM_SLOPEJUMPRIDE=0 = the first tick's at 1x and 0.5x only
      // a mini cube gets the same share, not made smaller with its jump: Discolite in GD (2026-12-25, tick 3728, a 2:1 slope at 4x, first
      // tick on it): 9.723 = 0.8 x 11.230 + 0.739. GDLM_MINISLOPEJUMP=0 = none for a mini cube
      const sAdd = !(SLOPE_JUMP && s.onSlope && s.slopeRise > 0 && (MINI_SLOPE_JUMP || !s.mini)) ? 0
        : SLOPE_JUMP_RIDE && (sp.name !== "0.5x" || HALFJUMP || (RIDE3 && s.mini)) ? 0.25 * launchOff(s.slopeRise, rodeSp(s, sp), s.slT || 0, m) : (SLOPE_JUMP_ADD[sp.name] || {})[s.slopeRise] || 0;
      // ... and the jump ends the slope for good: no launch of its own the tick after the top (Hexagon Force in GD, 2026-12-24, tick 6384: a jump
      // on the tick after the hold, vy 13.722 = 11.420 + 9.208 / 4; the sim threw it at 9.208). GDLM_JUMPEDGE=0 = the old throw
      if (JUMPEDGE) s.slopeEdge = false;
      s.pinT = s.onSlope ? s.tick - (s.slT || 0) : undefined;
      s.pin = JUMPPIN && s.onSlope && s.slopeRise > 0 && sp.yStart * MF(s) + sAdd < sp.x * s.slopeRise / 0.9 ? 2 : JUMPCAUGHT && s.onSlope && s.slopeRise > 0 && s.grav === -1 && s.mini ? -1 : 0;
      s.lb = 0; s.vy = s.grav * (sp.yStart * MF(s) + sAdd); s.grounded = false; s.onSlope = false; s.ring = false; s.act = "jump"; jumpS = s; }
    else if (m === "robot" && s.grounded && s.ring && !robotLate(s, inp)) {
      // half a cube jump; then while held it hovers (gravity cancelled) for 67 ticks at most, and a
      // release ends the hover for good (gdsolver: GD adds back the gravity it subtracts, budget 1.5)
      // off a rising slope it takes the slope's share like the cube's jump, not halved with the jump: Bonus #2 (27929950, tick 6400: 6.593) and
      // Bonus #4 (28270854, tick 2240: 6.642) in GD, 2026-12-25. GDLM_ROBOTSLOPE=0 = none
      const rAdd = robotShare(s, sp, m);
      if (rAdd && JUMPEDGE) s.slopeEdge = false;
      pinRobot(s, sp, rAdd);
      s.vy = s.grav * (sp.yStart * 0.5 * MF(s) + rAdd); s.grounded = false; if (rAdd) s.onSlope = false; s.ring = false; s.act = "jump"; s.hover = 0; s.hovL = undefined; s.robotLet = false;
      // the hover starts on the jump's own tick: no gravity on it (Fingerdash in GD, probe play 2026-12-12, steps 12356 (a held
      // landing jump) and 12617 (a fresh press): vy 5.590 = half the jump, held by the hover; the sim had 5.396).
      // GDLM_ROBOT_LJ=old = gravity on the jump tick
      // a fresh press on the ground: 67 ticks, the jump's own counted (GDLM 120 picks 3-3-3-3-3, jump at tick 14305, 5.590
      // through 14371); a button held through the landing: one more (v10, jump at 14261, 5.590 through 14328).
      // GDLM_ROBOT68=0 = 67 for both
      if (inp.held && ENV.GDLM_ROBOT_LJ !== "old") { noGrav = true; s.hover = inp.press || ENV.GDLM_ROBOT68 === "0" ? (HOVERWARP1 ? hoverBy(w, s) : 1) : 0; }
    // the ball's tap reads the held button, not the fresh-press flag: a hold that already made a cube jump, carried through a
    // ball gate, flips the ball on its first landing (GDLM 121 GD run 2, 2026-12-22: press 672 on the cube, ball gate in the
    // air, landed ~780, flipped, died; the sim had rolled on). The tap spends the hold (hDead). GDLM_BALLHOLD=0 = the old rule
    // the upside-down coyote holds for the ball too (Clutterfunk in GD, probe play 2026-12-12, step 8507: a flipped ball rolled
    // off a ceiling ledge and a press 3 ticks later still flipped it; an older run: 15 ticks later, at the 2g edge, so one tick
    // of slack). GDLM_BALLCOYOTE=0 = only on the ground
    } else if (m === "ball" && (s.grounded || headTap(s) && !(ORB_WINS && orbNow) || (ENV.GDLM_BALLCOYOTE !== "0" && (s.og && !thrown(s) || s.ogLast === s.tick - 1) && !(ORB_WINS && orbNow))) && ((s.ring && (inp.held || BALLKEEP)) || (inp.held && holdTaps(s)))) {
      // the ring's one tick after a release (RING_KEEP, measured on orbs) is no tap, as for the spider and the UFO below: On The Run (76000416)
      // and Xstep v2 (341613) in GD, 2026-12-25: a press in the air let go one tick before the ball lands, the ball rolled on both times
      // (ticks 20105 and 16961) where the sim flipped it. GDLM_BALLKEEP=1 = the old tap
      // tap: jump speed, flip gravity (which halves it), x 0.6 -> 3.354 at 1x towards the new floor
      // from a rising slope the jump takes a quarter of the slope's launch on top, and the flip leaves the slope for good, no launch
      // of its own after it (Hexagon Force in GD, log 1797080856014 tick 4369: a full 2:1 ride at 2x, vy 3.7056 = 0.3 x (11.420 +
      // 0.25 x 3.729), up; the sim threw it back down at -3.729). GDLM_BALLSLOPETAP=old = the old rule
      // upside down under a ceiling slope that falls ahead of it the same share (5 taps in GD: 4243988 at 8364: 3.706, 13703326 at 4204: 3.367,
      // 75191065 at 6304: 3.579, all 1:2; 2:1 at 3x 4.257 twice). GDLM_UDBALLTAP=0 = none
      const udTap = UDBALLTAP && s.grav === -1 && s.cslXe > 0 && (UDTAPMINI || !s.mini), tapRise = udTap ? s.cslRise : s.slopeRise;
      const slopeTap = udTap || (s.onSlope && s.slopeRise > 0 && (!s.mini || TAPSTAY) && K_BALLSLOPETAP);   // (a mini ball gets the same share: 3.583 in Inferno #3, 10068, TAPSTAY)
      // the ball's share is the full launch's however short the ride: the same 3.706 after 1 tick on the slope (tick 4327, two plays) and after
      // 14 (tick 4713, two plays) as after a full ride, all on 2:1 at 2x (Hexagon Force in GD, 2026-12-24 / 27). GDLM_BALLTAPFULL=0 = grows with it
      s.vy = s.grav * (sp.yStart * MF(s) + (slopeTap ? 0.25 * launchOff(tapRise, sp, BALLTAPFULL ? 24 : s.slT || 0, m) : 0));
      if (slopeTap) s.slopeEdge = false;
      flip(s); s.vy *= 0.6; s.ring = false; s.act = "tap"; if (HOLD_DEAD) s.hDead = true;
      // a tap from a button held through the landing starts without gravity, as the cube's landing jump (GDLM 120 picks 2-2-2-2-2,
      // both GD runs: press 31393, landed 31403, vy -3.354 on 31404 where the sim had -3.483). GDLM_BALLHELD=old = gravity on it
      // ... so does one whose press goes to a toggle orb on the same tick: the ball turns from the button held (Firework 75206202 in GD, 2027-01-01, 1730: -3.369 where the sim had -3.498). GDLM_BALLHELDT=0 = only after a landing
      if (K_BALLHELD && heldT(s, inp, landedLast, BALLHELDT)) noGrav = true;
    // a spider teleports on a landing only while the button is still down: the ring's one tick after a release (RING_KEEP,
    // measured on orbs) does not count (GDLM 120 v7 in GD, 2026-12-21: press 15160, release 15162, landed 15163, no teleport,
    // died; v6 landed a tick earlier, held, teleported). GDLM_SPIDERKEEP=1 = the old rule
    } else if (spiderGo(m, s, inp, orbNow)) { teleport(w, s); if (SPIDERFROM) landY0 = s.y; if (SPIDERFLY && landedLast && !inp.press) noGrav = true; s.ring = false; s.act = "teleport"; if (HOLD_DEAD) s.hDead = true; }
    // a UFO flaps only while the button is down, as the spider above: Hexagon Force in GD, attempt of 2026-12-25, a button pressed as a
    // cube and let go on the tick the cube takes the UFO portal (11286) gives no flap on 11287. GDLM_UFOKEEP=1 = the old flap
    else if (m === "ufo" && s.ring && (inp.held || inp.press || ENV.GDLM_UFOKEEP === "1")) {
      const flap = s.mini ? 6.8 : C.UFO_FLAP;
      // from a rising slope the flap takes a quarter of the slope's launch on top, as the cube's jump does, and the UFO's top speed of 8 caps it:
      // 75191065 in GD (2026-12-25, tick 3361, a 2:1 slope): 8.000 where a plain flap gives 6.871. One case. GDLM_UFOSLOPEFLAP=0 = the plain flap
      const add = UFOSLOPEFLAP && s.onSlope && s.slopeRise > 0 ? 0.25 * launchOff(s.slopeRise, sp, 24, "cube") : UDUFO && s.grav === -1 && s.cslRise > 0 && udFlap(s) ? (s.mini ? 9.541 : 8.129) - flap : 0;
      if (s.vy * s.grav < flap + add) s.vy = (flap + add) * s.grav;
      if (add) { s.onSlope = false; s.slopeEdge = false; }
      s.ring = false; s.grounded = false; s.act = "flap";
    } else if (m === "swing" && s.ring) { s.swingPend = true; s.ring = false; }
    if (m === "robot" && s.act !== "jump" && s.hover !== undefined && s.hover < C.ROBOT_HOVER && inp.held && !s.robotLet && !s.grounded) { s.hover += hoverBy(w, s); noGrav = true; }

    // a jump off a moving block starts from where the player stood: the block's own move of that tick is not added. Mechanical Showdown
    // (27786218) in GD, 2026-12-25, a cube off a sinking block: 2.516 = 11.18 x 0.225 exactly, the sim 0.383 less; Sidestep (18025697)
    // the same upside down under a rising one, three times. GDLM_CARRYJUMP=1 = the old sum. A ball's tap the same (Death #5 35418014, 18233 and
    // 16921, 152388952, 6423, 152803582, 3353, 27399722, 9113 in GD, 2026-12-28); GDLM_TAPCARRY=0 = only jumps
    if (carried && !CARRYJUMP && leaps(s)) s.y -= carried;
    const wasSlope = s.onSlope, rideT = s.slT || 0, rise0 = s.slopeEdge && wasSlope ? s.slopeRise : 0;   // ticks ridden on slopes in a row (launchOff)
    // time warp (id 1935, key 120 = the time scale): from the tick after the player's x passes one, a tick's x advance, y
    // move and velocity change all shrink by its factor (one above 1 does nothing to them). gdsolver on Dash's pair at x 4535
    // (0.2) and 4615 (back to 1): dx 1.950 -> 0.390, dvy 0.215 -> 0.043, each step on the 0.001 grid. PHYSICS.md "Time warp".
    const tw = (w.base || w).warps ? warpAt(w, worldXY(s)[0], s) : 1, vy0 = s.vy;
    const bugGrav = DUALFALL && s.dualBand && !(w.base || w).fixGrav ? -1 : s.grav;   // whose way up "falling" is judged by
    if (FORCEFLY && s.fPend && m === "ship") s.boost = true; speedOf(w, s, inp, m, sp, bugGrav, noGrav); if (s.fPend) { if (!s.dashing) s.vy = q3(s.vy + forceOf(s, m)); s.fPend = 0; }   // a dash sets its own speed (Dash, ticks 2128-2141)
    if (tw !== 1 && !s.dashing && m !== "wave") s.vy = warped(s, vy0, tw);
    if (carried && shipLeaves(s, m)) { s.y -= carried; carried = 0; }
    // GD keeps the position as a 32-bit float (CCPoint): x steps of 1.29825 land on 1.2982 / 1.2983 / 1.2984 in the probe mod's
    // per-step log, and a double x drifts 0.01-0.02 from the game over a minute (enough to miss an orb's edge: Electroman's
    // yellow orb at 2565 by 0.01, 2026-11-26). F32X=0 (GDLM_F32X=0) = the old double x
    const xdir = s.dir || 1;
    s.x = F32X ? Math.fround(s.x + xdir * sp.x * C.DT * tw) : s.x + xdir * sp.x * C.DT * tw;
    if (s.d !== undefined) s.d += sp.x * C.DT * tw;   // a level that turns its gameplay: the distance travelled (progressX)
    s.y = yStep(s.y, (m === "wave" && !s.dashing ? s.waveDy : s.vy * C.DTS) * tw);
    // GD presses at the end of a tick, so a spider on the ground teleports before that tick's blocks are looked at, and what waits at the
    // new spot (pads, orbs, portals) acts the tick after. The sim teleports in the step after, the same path from there on; only a
    // block that kills on the tick between is spared in GD (ladder play 152430888, tick 10304, 2026-12-25). Plans keep the sim's way (the
    // stricter one); a play recorded in GD is replayed GD's way: GD.run's option asGame. GDLM_SPIDERNOW=0 = off
    if (TPROWS && landY0 !== py0 && w.ySec && yCell(landY0) !== yCell(py0)) objs = stepObjs(w, s, sp);
    if (inp.spNow && spOn && spiderNow(w, s, m, objs, py0)) landY0 = s.y;
    const tpNow = SPIDERFLY && s.spT > s.tick && s.act === "teleport" && !s.dead, tpGrav = s.grav;
    // the tick after a spider's teleport (its first at the new spot)
    const tpNext = SPIDERFLY && m === "spider" && !tpNow && (s.spT === s.tick || s.act === "teleport");
    const yMoved = s.y, vyMoved = s.vy; awayB = null; slopeStill(w, s, wasSlope); movedY = PORTALLIFT ? s.y - carried : s.y;   // before any landing puts them back (a gravity portal on the ground, below)
    // GD's on-ground flag after leaving a surface without a jump (see "coyote" above)
    // ...but only where GD's flipped "is falling" test is still bugged: with "Fix Gravity Bug" on (kA32,1, every level we
    // write) it is mirrored, so an upside-down cube that walks off a ledge is falling at once and a press there does NOT
    // jump (GDLM 120 random tower in GD, probe play 2026-12-20, tick 11515: a flipped cube walked off a ledge at x 48481,
    // a press 2 ticks later did nothing in the game, the sim's coyote jumped; the rest of the run matched frame by frame).
    // The ball's Clutterfunk case is a main level (bug on). GDLM_COYOTE_FIX=0 = the coyote in every level.
    if (s.grounded) s.og = bugGrav === -1 && s.act !== "jump" && !((w.base || w).fixGrav && K_COYOTE_FIX);
    else if (s.og && -s.vy * s.grav > 2 * sp.g) { s.og = false; s.ogLast = s.tick; }
    // ...and the cube too (Clutterfunk in GD, probe play 2026-12-12, step 20260: an upside-down mini cube carried away from its
    // ceiling, then falling back, did not jump on a press 16 ticks later; the sim's coyote did). GDLM_COYOTE_AWAY=old = ball only
    else if (s.og && (m === "ball" || K_COYOTE_AWAY) && -s.vy * s.grav < 0) s.og = false;   // a ball moving away from its surface (launched, not rolled off: Blast Processing's probe run 2026-12-12, step 10012, an orb took that press in GD)
    if (s.act || (m !== "cube" && !(m === "ball" && ENV.GDLM_BALLCOYOTE !== "0") && !(m === "spider" && SPIDERCOYOTE))) s.og = false;
    s.grounded = false; s.onSlope = false; if (!(carried && carryDash(s) && dashStays(s, objs))) s.gI = undefined;
    if (s.udS || s.dnS) lineCarry(s, m, objs);   // past the slope's end: carried on first, then the blocks
    // a wave that slid along a block last tick (see the wave branch below)
    const slid = m === "wave" && s.waveOn; s.waveOn = false;

    const grew = s.grew && K_GROW_STOP; s.grew = false;
    if (BAND[m] || s.dualBand) {
      bandEdges(w, s, h, m, grew, inp.held);
    } else if (s.tpOut && s.tpAt < s.tick - 1) s.tpOut = false;
    // the ground
    // an upside-down cube that hits the ground hard dies; a soft touch does not. MEASURED 2026-11-26: the auto lab's v11
    // probe log, tick 1057, a flipped mini cube at vy -13.6 dies on the ground (no object); GDLM 67's videos: ~-6 dies, ~-1.7
    // lives (PHYSICS.md "Upside-down cube and the ground"). The cut, 4, is a guess inside that band.
    // The robot too (2026-11-26, auto lab v12 probe log, tick 4742: a flipped robot at vy -7.27 dies touching the ground, no
    // object; the sim had it land).
    // And a flipped player sunk more than 0.7 into the ground dies whatever its speed: auto beat 2's probe log, tick 7213, a
    // flipped spider sitting on the ground takes a robot portal, the robot's taller box sinks 1.07 in (moving away at +0.84)
    // and the game kills it (GDLM 67's soft touch, ~0.4 deep, lived). GDLM_FLIP_DEPTH=old = speed only.
    // GDLM_FLIP_GROUND=old = it never dies there
    else if (s.y - h <= 0) ground(s, m, h, objs, sp, wasSlope);

    // the block(s) landed on this step, applied after the block loop (feet / jumpSnap / applySnap / waveHeadOn / secOf were
    // closures made on every tick; as plain functions step() allocates no context: PERF.md "process.env in the tick")
    const landedOn = [];
    // a wave meeting a slope face: it slides when it comes in at a glancing angle (45 degrees onto
    // flat ground or a block top: seen) and dies head-on (down into a rising 45-degree slope, 90
    // degrees: the user's GDLM 44 zigzag, 2026-11-23_03-11-47.mkv ~25 s). The cut between 45 and 90
    // is not measured: 67.5. surf = the face's dy/dx; ceil = the face is above the wave.
    // a wave flying head-on into a slope dies once its whole box (half WAVE_HALF) touches the face (Deadlocked in GD, probe play
    // 2026-12-12, step 3590: dead with its centre 8 above a rising 45-degree face, alive at 11.9). FLOOR slopes only: under a ceiling
    // V the 1.5 kill box stays (Blast Processing's plan grazes a V's tip in GD; GDLM 89's wave climbs into one). GDLM_WAVESLOPE=old = 1.5 everywhere
    const WSK = ENV.GDLM_WAVESLOPE === "old" ? C.WAVE_KILL : C.WAVE_HALF * (s.mini ? 0.6 : 1);
    // where the wave's move put it, before a block's top sets it back up: a falling slope that carries on from that top takes the
    // wave down from the tick its foot point is on it, though its box still touches the block (full Hellgate in GD, 2026-12-23)
    const waveY = m === "wave" && WAVERIDE && s.vy < 0 ? s.y : null; let waveTop = null;
    let waveAlong = null;   // a wave flying down along a falling slope: its own speed, given back after the blocks (WAVEPARALLEL)
    let lifted = false;     // a moved block put a rising cube or robot on its top this tick (CUBERISE)
    let tipNow = false;     // a ship held on a floor peak's tip this tick (SHIPTIP)
    let ceilOff = false, rodeCeil = false;   // the ship slid a ceiling slope this tick (GD's rule, below)
    const K = objs.byKind, tp = K ? K.tp : objs, body = K ? K.body : objs, rest = K ? K.rest : inWalk(objs);   // a list with moved objects in it is not sorted: every loop below asks the kind itself
    if (TP_FIRST) for (const b of tpWalk(tp)) if (b.kind === "teleport" && !spent(s, b)) teleportsOf(w, s, b, vyMoved);
    // GDLM_ROOMS: a wave touching a D block (1755) this tick is safe against the blocks of this tick too (GLUNGUS's hockey
    // goalie, a mini wave between D-tiled rows, rides them from its first tick in GD); the arm used to come a tick late
    if ((DNOW || ROOMS) && m === "wave") for (const b of objs) if (b.kind === "modifier" && b.d.mod === "waveSafe" && touching(s, b)) { s.dArm = 2; break; }
    if (HARMNOW && !(s.hArm > 0)) armNow(s, objs, m);
    const thr0 = s.thr; let thrU, thrD;   // read by the gravity he ends the tick with: a pad that turns him comes before the blocks in GD
    if (PORTALMOVED && rideT) turnsFirst(s, rest, body);
    for (const b of body) {
      if (BLOCKTHROW && b.kind === "solid" && b.dyn && b.ty && !(m === "wave" && !(s.dArm > 0)) && touching(s, b)) { const v = blockRise(w, s, b) * 4; if (v > 1e-4) thrU = v; else if (v < -1e-4) thrD = v; }
      if (b.kind === "solid" && m === "wave") {
        // the wave dies only when its tiny kill box enters a block; it slides along faces
        if (WAVE143 && b.oneway && !(s.dArm > 0)) continue;
        if (s.dArm > 0 && waveSkips(s, b, h, objs)) continue;
        const i = C.WAVE_KILL;
        // a D block armed (1755: "the wave can touch blocks safely", GD Creator School): a wave that crossed a flat face this tick
        // -- a mini wave at 2x moves ~3.5 a tick, so its kill box can be inside the face before the touch below sees it -- is set
        // on the face, not killed (RainbowRoad v18, 2026-12-14: a mini wave held into its D-tiled roof died at the roof).
        // UNCHECKED in GD; GDLM_WAVE_DCROSS=old = the kill as before
        if (!b.oneway && s.dArm > 0 && ENV.GDLM_WAVE_DCROSS !== "old" && ov(s.x - i, s.x + i, s.y - i, s.y + i, b)) {
          // (this tick's speed; how far past the face one tick can carry it. A D block does not save a wave that meets a block's SIDE:
          // the full Hellgate's fourth GD play, 2026-12-23, tick 29511: a D-tiled block's front met 5.8 under its top, dead 2.0 before
          // the face, where the old margin of |vy| + 4 lifted it 10.8 onto the top. GDLM_WAVE_DSIDE=old = that)
          const v = s.vy || vy0, dy = ENV.GDLM_WAVE_DSIDE === "old" ? Math.abs(v) + 4 : Math.abs(v) * C.DTS + 1 + (WAVELIFT && b.dyn && b.ty ? Math.abs(blockRise(w, s, b)) : 0);   // a block a trigger moves may have come that much further
          if (v > 0 && s.y - b.y0 < dy) { s.y = b.y0 - h; s.vy = 0; continue; }
          if (v < 0 && b.y1 - s.y < dy) { s.y = b.y1 + h; s.vy = 0; s.waveOn = true; continue; } }
        if (!b.oneway && s.dArm > 0 && ENV.GDLM_WAVE_DSIDE !== "old" && s.x < b.x0 && s.x + C.WAVE_FACE_KILL > b.x0 && s.y < b.y1 - i && s.y > b.y0 + i) { s.dead = true; s.why = "block side"; s.killer = b.o; continue; }
        if (!b.oneway && ov(s.x - i, s.x + i, s.y - i, s.y + i, b)) { s.dead = true; s.why = "block"; s.killer = b.o; continue; }
        if (!touching(s, b)) continue;
        // sliding off a block's end kills: once the wave's centre is past the face it slid on, its
        // box still on the corner is a hit, not a landing (the user's GDLM 44 runs, 2026-11-23: two of
        // two deaths exactly as the centre passed the block's top-right corner; PHYSICS.md "Wave")
        // (a seam to the next block of the same face is not an end)
        if (slid && !(s.dArm > 0) && !b.oneway && (s.x > b.x1 || s.x < b.x0) && !faceGoesOn(objs, b, s.x)) {
          s.dead = true; s.why = "block edge"; s.killer = b.o; continue;
        }
        // GD does NOT slide the wave on a block face (probe logs, live scenery lab, 2026-11-28: 3 of 3 attempts flew into
        // a block row's top / underside at 45 degrees with no snap and died with the centre 2.0-2.5 from the face, alive at
        // 3.3-3.8): without a D block armed, a wave whose centre comes within WAVE_FACE_KILL of a flat face dies there.
        // Only the band's floor / roof hold it (above). GDLM_WAVE_SLIDE=old = the old slide. PHYSICS.md "Wave".
        if (!WAVE_SLIDE_OLD && !(s.dArm > 0) && !b.oneway) {
          const k = C.WAVE_FACE_KILL;
          if (ov(s.x - k, s.x + k, s.y - k, s.y + k, b)) { s.dead = true; s.why = "block face"; s.killer = b.o; }
          continue;
        }
        if (waveTop !== null && Math.abs(b.y1 - waveTop) < 0.5 && s.x > b.x0) continue;   // already on the falling slope after it
        if (s.vy <= 0 && (s.y >= b.y1 || wasOver(s, b, h, py0, -1))) { s.y = b.y1 + h; s.vy = 0; s.grounded = s.grav === 1; s.waveOn = true; }
        else if (s.vy >= 0 && (s.y <= b.y0 || wasOver(s, b, h, py0, 1))) { s.y = b.y0 - h; s.vy = 0; s.grounded = s.grav === -1; s.waveOn = true; }
      } else if (b.kind === "solid" && FLY[m]) {
        flySolid(w, s, b, h, m, objs, body, wasSlope);
      } else if (b.kind === "solid") {
        if (!touchLand(s, b, h, m)) continue;
        // riding a ceiling slope upside down, the block that carries on from its low end does not catch the cube (as the ship)
        // the ball by the same rule (Hexagon Force's dual balls, block 662: the upper one lost its slope to a thin block at the low end and
        // left with half the launch its twin gets on the same piece below). GDLM_BALLCARRY=0 = the block catches the ball
        if (s.cslXe !== undefined && (m === "cube" || (m === "spider" && SPSLOPE) || (m === "ball" && BALLCARRY) || (m === "robot" && ROBOTCARRY)) && s.grav === -1 && (Math.abs(b.y0 - s.cslY0) < 0.5 || LINELOW && m === "cube" && Math.abs(b.y1 - s.cslY0) < 0.1 && b.y1 - b.y0 < 3) && (s.cslXe >= 0 ? Math.abs(b.x0 - s.cslXe) < 0.5 : Math.abs(b.x1 + s.cslXe) < 0.5)) continue;
        // ... nor does a block hidden behind that slope's own face, up to its low end (Blast Processing in GD, attempt 1798148175345,
        // 2026-12-24, tick 18565: an upside-down mini ball sliding down a 45-degree ceiling slope passes a 1.5 wide plank set in the
        // slope's last units and slides on; the sim put it 7.5 lower under the plank and flat). GDLM_BEHINDSLOPE=0 = the old catch.
        // An upside-down robot too (25886024, 13395: a plank at 19738.5 behind the slope that ends at 19740)
        if (HIGHLINE && m === "cube" && lineOnSlope(s, b, objs)) continue;
        if (m === "ball" && !wasSlope && slowLand(s, b, objs, h)) continue;
        if ((wasSlope ? postBy(m, s, b, objs) : pastSlope(m, s, b, objs, h)) || (m === "ball" || m === "spider") && ballPost(s, b, h, objs, sp)) continue;
        if (carryStop(s, m) && b.y0 < s.y + h && s.y + h - b.y0 <= 15 && s.y < b.y0) { s.y = b.y0 - h; s.vy = 0; if (CARRYWAIT) s.udC = -s.tick; else { s.grounded = true; standOn(s, b); } continue; }
        if (m === "cube" && s.grav === -1 && s.vy > 0 && (CEILRAMP && ceilRamp(s, b, objs, h) || PASTTIP && tipLine(s, b, objs, h, wasSlope))) continue;
        if (slopeCovers(objs, b, s, m, h)) continue;
        const toward = s.vy * s.grav <= 0 || DASHLAND && s.dashing && m === "cube" || slopeStep(s, b, objs, wasSlope, h);
        // a cube that falls through the line of a falling slope which starts at this block's end lands on the slope, not on the block's last
        // bit beside it, and slides down past it (Hexagon Force in GD, 2026-12-25, tick 5890: 10.9 down, a thin line ending 7.7 behind the
        // cube's middle; the sim held it on the line, then let it fall after the slope). GDLM_FALLSLOPE=0 = the block first
        if (FALLSLOPE && m === "cube" && toward && !s.mini && s.x > b.x1 && (s.grav === 1 ? fallSlope(s, b, objs, h, wasSlope, vyMoved, yMoved) : !wasSlope && vyMoved > 1 && slopeAway(s, b, objs, h))) continue;
        if (ENDSLIP && m === "cube" && toward && endSlip(s, b, objs, h, vyMoved, wasSlope, yMoved, sp)) continue;
        if (m === "ball" && ballFoot(s, b, objs, h)) continue;
        if (s.grav === 1 && toward && (LAND ? Math.max(landFrom(s, landY0, yMoved) - h, feetOf(s, h)) >= b.y1 - LAND : feetOf(s, h) >= b.y1 - C.SNAP)) { s.y = b.y1 + h; s.vy = 0; s.grounded = true; standOn(s, b); if (SNAP_ON && m === "cube") landedOn.push(b); continue; }
        if (s.grav === -1 && toward && (LAND ? Math.min(landFrom(s, landY0, yMoved) + h, feetOf(s, h)) <= b.y0 + LAND : feetOf(s, h) <= b.y0 + C.SNAP)) { s.y = b.y0 - h; s.vy = 0; s.grounded = true; standOn(s, b); if (SNAP_ON && m === "cube") landedOn.push(b); continue; }
        // a head reaching a solid with "flip on head hit" (2866) armed: gravity flips and the player stands on that
        // ceiling (PlayerObject::didHitHead; gdsolver on Dash t=2,748-2,749: y face - half, on the ground at once);
        // with "no auto jump" (1813) armed too the held button is dropped until it is let go
        if (s.fhArm > 0 && !b.oneway && s.vy * s.grav > 0 && (s.grav === 1 ? s.y < b.y0 && s.y + h >= b.y0 : s.y > b.y1 && s.y - h <= b.y1)) {
          s.y = s.grav === 1 ? b.y0 - h : b.y1 + h; s.grav = -s.grav; s.vy = 0; s.grounded = true; s.onSlope = false;
          s.lflip = true; s.act = "head flip"; s.rot = Math.round(s.rot / 90) * 90;
          if (s.najArm > 0) { s.najHold = true; s.lb = 0; s.ring = false; }
          continue;
        }
        // a ball going up into a block's underside bumps its head: set 9 under the face, vy 0, then falls back (Clutterfunk in GD,
        // probe play 2026-12-12, step 11028: y 51.000 under a block at 60, the tick the sim's centre passed 51: a mini ball, half 9;
        // the full-size ball stops 15 under, the full Hellgate 2026-12-23, ticks 14474 and 15738). GDLM_BALLHEAD=9 = 9 for both
        // GDLM_BALLHEAD=old = no bump (as the cube)
        // only a head less than the feet's 10 in: a ball that comes in from the block's side, 13.8 deep, is left alone and dies when its
        // middle gets there (community level 39853981 in GD, 2026-12-25, ticks 5348 and 5355). GDLM_BALLSIDE=0 = lifted at any depth
        const bh = ENV.GDLM_BALLHEAD === "9" ? 9 : h, deep = s.grav === 1 ? s.y + h - b.y0 : b.y1 - (s.y - h);
        if (m === "ball" && ENV.GDLM_BALLHEAD !== "old" && !b.oneway && s.vy * s.grav > 0 && (deep <= 10 * h / 15 + 1e-6 || ENV.GDLM_BALLSIDE === "0") &&
            (s.grav === 1 ? s.y < b.y0 && s.y + bh > b.y0 : s.y > b.y1 && s.y - bh < b.y1)) { s.y = s.grav === 1 ? b.y0 - bh : b.y1 + bh; s.vy = 0; continue; }
        // an H block armed (1859, GD Creator School: "touch the underside of blocks in the Cube/Robot/Spider gamemodes"): a
        // head whose kill box reaches a block from the head side bumps it (set under it, speed toward it dropped) instead of
        // dying; with HHEAD (above) where the BOX meets the underside, as GD does
        if (m === "ball" && b.dyn && b.ty && ballPush(w, s, b, h)) continue;
        if (CUBERISE && b.dyn && (liftable(m) || BALLRISE && m === "ball" && wasSlope) && !b.oneway && s.vy * s.grav > 0 && risesUnder(w, s, b, s.grav === 1 ? b.y1 - (s.y - h) : s.y + h - b.y0)) {
          s.y = s.grav === 1 ? b.y1 + h : b.y0 - h; lifted = true; if (m === "ball") ballRisen(s, b); if (LIFTJUMP && m === "cube" && s.buffered && s.vy * s.grav < RISELAND) s.grounded = true; if (m === "cube") overtaken(w, s, b, inp); continue; }
        const i = C.INNER / 2;
        if (headPressed(w, s, b, h) || flipSafe(s, b, i, h, objs)) continue;
        if (s.hArm > 0 && !b.oneway && !(HFALL && m === "cube" && s.vy * s.grav < 0) && (m === "cube" || m === "robot" || m === "spider") && (s.grav === 1 ? s.y < b.y0 : s.y > b.y1) &&
            (ov(s.x - i, s.x + i, s.y - i, s.y + i, b) || (HHEAD && s.vy * s.grav > 0 && (s.grav === 1 ? s.y + h > b.y0 && s.y + h <= b.y0 + HDEEP : s.y - h < b.y1 && s.y - h >= b.y1 - HDEEP)))) { headStop(s, b, h, objs); continue; }
        if (s.mini && upPast(s, b, h)) continue;
        if (!b.oneway && innerHit(s, b, i) && !rampSaves(s, b, objs)) { s.dead = true; s.why = "block"; s.killer = b.o; continue; }
        // outer box overlapping a block's head side does nothing for the cube (no head bump):
        // the user's red-orb dive grazes a ledge corner and carries on (recording, 109.8 s)
      } else if (b.kind === "slope" && (spikySlope(s, b, h, yMoved) || m === "wave" && (wavePast(s, b, h) || waveTip(s, b, h)) || m === "ball" && (ballUp(s, b, h, objs, w) || ballFront(s, b, h)) || m === "cube" && tipHead(s, b, h) || m === "robot" && robotHead(s, b, h))) { continue;
      } else if (b.kind === "slope" && b.ceil) {
        // a ceiling slope (UNCHECKED against the game): flying modes and an upside-down player slide
        // along its underside; an upright cube only dies in it (no head bump)
        // (a spider that rides one up reaches for the next tile a tick before its box is in it, CEILSTICK below)
        if (UDBALLTIP && (m === "ball" || m === "robot" && ROBOTTIP) && udBallTip(s, b, objs, h, yMoved, wasSlope, sp)) { rodeCeil = true; continue; }
        if (vStand(s, b, objs, h, m, wasSlope || rideT)) continue;
        if (m === "wave") { const k = waveUD(s, b, h, sp, objs, wasSlope); if (k === 2) tipNow = true; if (k) continue; }
        if (UDTIPBLOCK && tipUnder(s, b, objs, h, m, sp, rideT)) { rodeCeil = true; continue; }
        if (farUnder(w, s, b, m, h)) continue;
        if (overFlat(s, b, m, h, py0, objs)) continue;
        const shipGd = (m === "ship" || (UFOCEIL && m === "ufo")) && s.grav === 1 && !CEIL_OLD && (!s.mini || (MINISHIPFOOT && (m === "ship" || MINIUFO)));
        // an upside-down cube under a ceiling slope sits where GD's collidedWithSlopeInternal puts it, its centre
        // h / cos(angle) under the line at its own x (the foot rule, as on a floor slope): Fingerdash in GD (probe log
        // 1797123151881, 19657) lands 21.2 under a 45-degree ceiling slope's line where the corner rule caught it 4.9 lower.
        // GDLM_UDSLOPE=0 = the corner rule
        const udGd = (m === "cube" || ROBOTUD && m === "robot") && s.grav === -1 && (!s.mini || (TIP2 && (!rideT || (RIDE3 && s.slMini)))) && ENV.GDLM_UDSLOPE !== "0";
        // an upside-down SPIDER rides it by the same rule with its own half (13.5): GDLM 120 v9 probe run 1797888907532, ticks
        // 39342-39349: teleported onto a flipped 45-degree slope 10 before its low end it sits level with vy 0 until its foot
        // point passes that end, is held there a tick, then launched at vy -2.962; the corner rule threw it off 3 ticks sooner at
        // -5.77. Landing with the centre already past the low end is no slope ride (v8's run: it stays level, CEILSEAM below).
        // GDLM_SPSLOPE=0 = the corner rule
        // the upside-down robot too, as on floor slopes: a 2:1 one flush after a flat ceiling pushed it down only once its foot point was past the
        // corner, 11.7 later than its box's corner (28794068 in GD, 2026-12-25, tick 6488). GDLM_UDROBOT=0 = the corner rule
        const spGd = SPSLOPE && !SLOPE_OLD && (m === "spider" || (UDROBOT && m === "robot")) && s.grav === -1 && (!s.mini || MINISPIDER && m === "spider") && (s.cslEdge === b.i || !(b.down > 0 ? s.x > b.x1 : s.x < b.x0));
        // an upright cube RISING into it with its head dies the tick its centre comes within h / cos(angle) of the line, GD's own
        // slope distance (the full Hellgate in GD, probe 2026-12-23, attempt 1798017341914: a pad threw the cube at a 45-degree
        // ceiling slope, 23.9 under the line on tick 6412, 19.7 on 6413 = dead, limit 21.2; the sim pushed it down and went
        // on). The robot by the same rule, UNMEASURED; the ball's push (below) was measured falling. The spider by it with its own half
        // (13.5: limit 19.1): the full Hellgate in GD, attempt 1798033190590, thrown by a pink pad through its portal, 20.2 under the
        // line on its last tick alive, 17.6 on tick 9672 = dead; the sim bumped it down and went on. GDLM_CEILHEAD=0 = the old push
        if (CEILHEAD && headOnSlope(s, b, h, m)) continue;
        // a MINI one rides it by its own half (Theory of Everything 2 in GD, 2026-12-24, ticks 3006-3012: a mini upside-down ship met a
        // 45-degree ceiling slope 9 / cos(45) under its line, slid down it with vy 0, was held a tick at the low end and thrown off at
        // -2.762; the sim stopped it at the low end's level and threw it down at slope speed). GDLM_MINICEIL=0 = the old rule
        // the UFO too: ToE2 (3813-3815) had it still free 5.1 under that line where the corner rule had caught it (SPIKE SLOPES above)
        const udRide = UDRIDE && !CEIL_OLD && (m === "ball" || m === "ship" || (UFOCEIL && m === "ufo") || (SWINGRIDE && m === "swing")) && s.grav === -1 && (!s.mini || MINICEIL);
        if (spikeSlope(s, b, h)) { s.dead = true; s.why = "spike slope"; s.killer = b.o; continue; }
        // an upright ball falling beside a ceiling slope that falls ahead of it is pushed down along it, 15 / cos(angle) under the line and level with
        // the low end once its point is past that, and keeps its own vy (114044570 in GD, 2026-12-25, ticks 4429-4432, a 2:1 slope; mini
        // and a ball going up unmeasured). GDLM_BALLDOWN=0 = the box's corner decides, and only once the inner box is in
        // the same for a robot turned upright under the slope it was riding, but it sets off at -2 at least, as the ship let go does (ROBOTDOWN)
        const ballDown = downAlong(s, m, b, h, objs);
        const bot = slopeBottom(b, s.x, WAVECEILBOX && m === "wave" ? h : undefined, shipGd || udGd || spGd || udRide || ballDown || waveRound(s, m), spGd || s.mini || waveRound(s, m) ? h : undefined) ?? nextCeil(s, b, h, m) ?? shipFore(s, b, h, m) ?? shipPast(s, b, h, m) ?? turnFore(s, b, h, m) ?? tipFore(s, b, h, m, objs);
        // an upside-down cube falling away in front of a ceiling slope's tip (its box over the tip, its middle not yet at the slope but
        // already under the slope's top): GD puts it 15 / cos(angle) under the slope's line drawn on past the tip and keeps its speed
        // (Fingerdash in GD, probe play 2026-12-25, tick 19637: 7.156 down in one tick, vy -9.884 kept, not yet on tick 19636 with the
        // middle 0.6 over the top). MEASURED on that one fall; other modes left alone. GDLM_TIPPUSH=0 = it falls past the tip
        if (bot === null && udGd && !s.mini && b.down > 0 && s.x + h > b.x0 && s.y + h > b.y0 && tipTouch(s, b, h, wasSlope, yMoved)) continue;
        if (HIGHLINE && bot === null && udGd && (!wasSlope || MINIHIGH && s.slopeI === b.i) && highLine(s, b, h, vyMoved, sp)) continue;
        if (bot === null && nextSteeper(s, b, h, udGd, wasSlope)) continue;
        if (ballDown) { if (bot !== null && s.y + h > bot) pushDown(s, m, b, h, bot); continue; }
        if (bot === null) continue;
        if (ENDBLOCK && udGd && !wasSlope && s.cslEdge === undefined && s.cslXe === undefined && endBlock(s, b, objs, h)) continue;
        if (waveUnder(s, b, h, m, objs, bot, wasSlope)) continue;
        if (m === "wave" && s.vy > 0 && !(s.dArm > 0) && waveCeil(s, b, WSK)) continue;   // a D block armed: it slides the slope instead
        // a wave turning DOWN under a ceiling slope is not pulled onto it (Hellgate 1:34 v16 in GD, probe 2026-12-20, tick 7082: the
        // release under a 45-degree ceiling slope, GD drops 1.30 like any turn; the sim snapped it 8.27 down to the line - h, so
        // the route ran 6.98 lower from there and cleared a corner GD died at, 31.2 s). GDLM_WAVECEILSNAP=1 = the old snap
        // and a wave flying alongside one is not held under it either (tick 7226 there: held flat 3 ticks under a rising ceiling
        // slope it passes in GD): an unarmed wave only dies on a ceiling slope (head-on above, or its inner box in it below)
        const slopeV = -sp.x * b.rise * b.down / 0.9;
        // ... and upside down too (Hellgate 1:34 v19 / v20 in GD, probe 2026-12-20, tick 6949: an upside-down wave rising beside a
        // 45-degree ceiling slope flew on past it 14.5 under its line; the sim caught it and slid it up at slope speed, 5.56
        // lower, and the route then cleared a roof GD died on at 29.3 s). GDLM_WAVECEILFLIP=1 = the old ride when upside down
        const unarmedWave = m === "wave" && !(s.dArm > 0) && ENV.GDLM_WAVECEILSNAP !== "1";
        const rides = (FLY[m] && !unarmedWave) || (s.grav === -1 && !(unarmedWave && ENV.GDLM_WAVECEILFLIP !== "1"));
        if (s.pin && m === "cube" && s.grav === -1 && b.down > 0 && s.y + h > bot && s.y + h <= bot + C.SNAP + 2) { s.y = bot - h; s.pin = 2; continue; }
        if (ceilOff) continue;
        if (shipGd || udGd || spGd || udRide) {
          // GD's ship under a ceiling slope (MEASURED 2026-11-26, the user's Hexagon Force probe log, steps 3010-3079): it
          // slides 15 / cos(angle) under the line with vy 0, is held level with the low end the tick its point passes it,
          // and the tick after is launched down (vy -3.729 off a 2:1 slope at 2x; other slopes and speeds scaled like the
          // floor launch, UNMEASURED); the block that carries on from the low end does not push it down meanwhile
          const kk = (spGd || s.mini ? h : 15) * Math.tan(Math.atan(b.rise) / 2), edge = b.down > 0 ? s.x + kk > b.x1 : s.x - kk < b.x0;
          if (VTIP && (udRide || (shipGd && TIP2) || (udGd && UDVTIP)) && b.down < 0 && edge && s.cslEdge !== b.i && objs.some(q => q !== b && q.kind === "slope" && q.ceil && q.down > 0 && Math.abs(q.x1 - b.x0) < 1 && Math.abs(q.y0 - b.y0) < 1)) continue;
          if (thrownBy(s, b, edge) || edge && s.udS && udNext(s, b, h)) continue;
          if (edge && s.cslEdge === b.i) {
            if (UDUFO && m === "ufo" && udRide && b.down < 0) { if (s.x < b.x0) { s.y = b.y0 - h; s.vy = 0; rodeCeil = true; } else s.cslEdge = undefined; continue; }
            if (offEnd(s, m, b, h, objs, udGd, udRide)) { s.vy = SLOPETIME ? -launchOff(b.rise, sp, rideT, m) : -(udGd || spGd ? UD_LAUNCH : CEIL_LAUNCH) * slopeLaunch(b.rise, sp); s.y = Math.min(s.y, b.y0 - h + 0.5); if (downOver(m, shipGd, udRide) && s.vy < C.SHIP_DOWN) s.boost = true; if (BALLTHROWN && m === "ball" || m === SWINGTHROWN) { ceilOff = true; rodeCeil = false; s.flC = -1; s.thrX = b.x1; } if (udRide) udPeak(s, b, h, sp); }
            s.cslEdge = undefined; continue;
          }
          const shipDown = shipGd && SHIPCEIL, riding = underIt(s);
          // only the tip is met, from past the low end: not yet while it is under a unit deep, and no tip where the ceiling carries on level
          const tip = tipOnly(s, m, shipGd, edge, riding);
          if ((tip || CLIMBTIP && udGd && !s.mini && !riding && !wasSlope && (lowEnd(b, bot) || PASTTIP && b.down > 0 && !rideT) && s.vy > 0) && s.y + h <= b.y0 + TIP_DEEP && s.y + h > b.y0) { s.tipT = s.tick; continue; }
          // a ceiling slope that climbs away from an upside-down spider keeps hold of it: the full Hellgate in GD (5th play, 2026-12-23,
          // ticks 31181-31245 and 189.5 s), teleported onto a run of 45-degree slopes it goes up along them with vy 0; the sim let go and
          // fell after them, up to 28 units behind. The cube too (UDSTICK). GDLM_CEILSTICK=0 = the old fall
          if (s.flC === -1 && b.down > 0 && s.vy < 0) { if (s.y + h > bot && s.y + h <= bot + C.SNAP + 2) { s.y = bot - h; if (m === "ball") s.riseT = s.tick; } continue; }   // thrown off, the slope only pushes it on (4285-4296)
          const stick = riding && sticksTo(w, s, b, m, h, bot, edge, sp, inp, spGd, shipGd, udGd, udRide);
          // an upside-down cube thrown up at a ceiling slope that climbs away from it is on it a tick sooner than its feet get there, once
          // the line is nearer than it moves in a tick (Half Past Twelve 40937291 in GD, 2026-12-25, tick 5331: 0.84 short of a 45-degree
          // line at 0.5x, put on it and jumping the tick after; 3.17 short a tick before, still flying). MEASURED on that one landing;
          // falling ceiling slopes and other modes left alone. GDLM_UDREACH=0 = the old landing
          // the ball by the same rule (4243988 in GD, tick 8718: 0.31 short of a 1:2 line, on it and flipping the tick after). GDLM_BALLREACH=0
          const reach = !riding && !wasSlope && b.down < 0 && !edge && reaches(m, s, udGd, udRide, shipGd, bot - s.y - h, (s.x - px0) * b.rise);
          if (SHIPEXT && stick && m === "ship" && shipGd && s.grav === 1 && inp.held) s.shS = b;
          if (thornUp(s, m, b, h, bot) || grew && grownUnder(s, m, b, h, bot)) continue;
          if (stick || reach || (s.y + h > bot && s.y + h <= bot + C.SNAP + 2 && s.vy >= (b.down > 0 && (shipDown || slowHold(s, m, udGd, riding, rideT) || udUfo(m, udRide, 1) || udSwing(m, udRide)) ? slopeV : 0) - 1e-6)) {
            s.y = bot - h; s.vy = underV(s, m, b, inp, shipDown, udRide); if (spGd || udRide || (udGd && TIP2)) s.grounded = true; if (udGd && s.mini) s.slMini = true; if (udGd && TIP2 && (!s.mini || JUMPPIN) && b.down > 0) { s.onSlope = true; s.slopeRise = b.rise; } s.cslRise = b.rise; rodeCeil = true; s.cslY0 = b.y0; s.cslXe = b.down > 0 ? b.x1 : -b.x0; s.cslEdge = edge && !(udGd && !s.mini && lowEnd(b, bot)) ? b.i : undefined; if (udGd || udRide) udEnd(s, b, m, h, objs, udGd, bot);
            continue;
          }
        }
        if (FLIPOFF && m === "cube" && s.grav === 1 && b.down > 0 && s.vy < 0 && flipOff(s, b, h, sp, rideT)) continue;
        if (udGd && udCarried(s, b, h, bot)) continue;
        if (rides && s.y + h > bot && s.y + h <= bot + tipReach(s, m, b, wasSlope) && s.vy >= Math.min(slopeV, 0) - 1e-6) {
          s.y = bot - h; if (s.grav === -1) s.grounded = true;
          s.vy = ridesAt(s, m, b, bot, slopeV);
          // past the ceiling slope's low end (its corner still touching, a block carrying on level there) GD keeps an
          // upside-down rider level: GDLM 120 v8 probe run 1797885098553, tick 39350, a spider teleported up onto the seam of a
          // flipped 45-degree slope and a flat block stayed on the ceiling with vy 0; the sim had dropped it at vy -5.77.
          // GDLM_CEILSEAM=0 = the old rule
          const pastLow = CEILSEAM && (b.down > 0 ? s.x > b.x1 : s.x < b.x0);
          if (s.grav === -1 && pastLow) s.vy = Math.min(s.vy, 0) > -1e-6 ? 0 : s.vy;
          else if (s.grav === -1) { s.vy = slopeV; s.onSlope = true; }
        } else if (s.y + h > bot + (rides ? C.SNAP + 2 : 0)) ceilDeep(s, b, h, m, bot);
      } else if (b.kind === "slope") {
        // the tick the foot point passes the top of the slope it rides, GD holds the player at the top (its slope y is
        // clamped to the slope's height, the player's speed is 0); the launch comes the tick after (GDLM 52 probe log,
        // steps 828-829: y exactly the top, then the launch tick moves by one tick of gravity from 0)
        if (!SLOPE_OLD && s.grav === 1 && (m === "cube" || (m === "ufo" && UFO_SLOPE) || (m === "ball" && BALL_FOOT) || LEG_FOOT(m) || SHIP_FOOT(m, s)) && wasSlope && rodeIt(s, b) && b.up > 0 && slopeTop(b, s.x, undefined, h) === null && slopeTop(b, px0, undefined, h) !== null) {
          if (m === "ufo" && ufoTopOff(s, b, h, yMoved, vyMoved, inp.held)) continue;
          if (m === "ship" && shipTop(s, b, h, inp, yMoved)) continue;
          s.y = b.y1 + h; s.grounded = true; s.onSlope = true; s.vy = topV(m, s, b, inp, vyMoved); s.slopeRise = b.rise * b.up; s.slopeEdge = true; continue;
        }
        // an UPSIDE-DOWN wave diving into a floor slope dies head-on too (Deadlocked in GD, probe play 2026-12-12, step 3803: the
        // whole-box rule gives GD's death tick; before, an upside-down wave skipped floor slopes). GDLM_WAVESLOPE=old = skip
        // ... and since 2026-12-24 in every other way as well: a wave's gravity only turns its button round, so upside down it meets a
        // floor slope by the upright wave's rules below. Before, it passed through one it reached level or going up (Geometrical
        // Dominator's saved route slid on the band floor through three 2:1 peaks). GDLM_FLIPWAVE=0 = the old pass
        if (m === "wave" && waveFloor(s, b, WSK)) continue;
        if (waveY !== null && (s.grav === 1 || FLIPWAVE) && b.up < 0 && s.x > b.x0 && s.x < b.x1 && (s.y === waveY || (s.vy === 0 && Math.abs(s.y - h - b.y1) < 1e-6))) {
          const t = slopeTop(b, s.x, undefined, h);   // (a wave riding a 45-degree slope moves exactly along its line: the 0.05 keeps the contact)
          if (t !== null && waveY - h < t + 0.05) { s.y = Math.min(waveY, t + h - 1e-3); if (!WAVEPARALLEL) s.vy = -1e-3; else { if (waveAlong === null) waveAlong = s.vy; s.vy = -1e-3; } }
        }
        // an upside-down player flying or falling into a FLOOR slope meets it with its head and dies within 15 / cos(angle) of the line,
        // the mirror of CEILHEAD above (Theory of Everything 2 in GD, attempt 1798148304617, 2026-12-24: an upside-down mini ship held
        // down onto a rising 45-degree floor, 21.8 over the line on tick 9352, 19.95 on 9353 = dead, limit 21.2 although it is mini).
        // Before, only the wave met such a slope and every other mode went straight through. The other modes and the full-size ship
        // (which slides under a CEILING slope when upright) by the same rule, UNMEASURED. (2026-12-29: that slope is made of thorns, 366; on a plain one a mini ship is caught and carried up: Sonic Wave 26681070, 4696.) GDLM_FLIPHEAD=0 = the old pass
        if (FLATUNDER && underSlope(s, b, h, m, py0)) continue;
        if (SLOPEUNDER && s.grav === -1 && m !== "wave" && s.vy >= 0 && !joinUp(s, b, m) && py0 + h <= b.y0 + (m === "cube" && !(UNDERRIDE && rideT && b.x1 <= s.x) ? UNDERSIDE : m === "ball" && HEADUNDER && !rideT && s.y < b.y0 ? HEADDEEP : 0.5) && touching(s, b)) {
          s.y = b.y0 - h; s.vy = 0; s.grounded = true; s.onSlope = false; continue;
        }
        if (FLIPSHIP && s.grav === -1 && (!s.mini || (MINISHIPFOOT && (m === "ship" || MINIUFO))) && (m === "ship" || m === "ufo" || m === SWINGFLOOR && !s.mini) && (touching(s, b) || ufoOver(s, b, objs, inp, h) || EDGETHROW && (m === "ship" || m === SWINGFLOOR) && s.cslXe === b.x1 && s.y - h >= b.y1 && s.y - h < b.y1 + 1)) {
          const on = flipShip(w, s, b, h, inp, sp, rideT, objs); if (on === 2) rodeCeil = true; if (on) continue; }
        if (s.grav === -1 && m !== "wave" && headMet(s, b, h, m, sp, objs, px0, py0)) continue;
        if (touching(s, b) && spikeSlope(s, b, h)) { s.dead = true; s.why = "spike slope"; s.killer = b.o; continue; }
        if ((s.grav !== 1 && !(FLIPWAVE && m === "wave")) || !touching(s, b) || ufoPinch(s, b, objs, h, m)) continue;
        // the UFO too (MEASURED 2026-11-26, the auto lab's v11 probe log, ticks 736-745: a mini UFO rides a 45-degree slope
        // with its centre 9 + 9 tan(22.5) over the line, GD's foot rule with its own half; GDLM_UFO_SLOPE=old = the old corner)
        // the ball too? Hexagon Force in GD (probe play 2026-12-12, tick 4325) landed a falling ball on a 1:2 slope 5.7 lower than the
        // old corner rule, exactly where GD's foot rule puts it; but it then leaves the slope top 2 ticks before the sim. Across
        // every probe log it changes no death, so it stays opt-in until the top is measured: GDLM_BALL_FOOT=1
        // the wave's head-on test comes before the foot rule, whose point runs past a slope's high end (Deadlocked in GD, probe
        // play 2026-12-12, step 4254: a wave diving at a 45-degree peak's top died; the foot point past the end skipped the slope)
        // GDLM_WAVESLOPE=old = after it
        // the head-on test reads the slope's own steepness, not two samples a unit apart: within a unit of the high end the second
        // sample was clamped to the end and a 45-degree slope read as 0.3 (Deadlocked in GD, replay 7, tick 3595: a wave diving
        // onto a peak 0.3 before its top died where the sim glided over). GDLM_WAVESURF=old = the two samples
        const waveFirst = ENV.GDLM_WAVESLOPE !== "old";
        // ... but not once the wave's centre is past the high end (the face is behind it): Blast Processing's plan dives over a
        // 45-degree peak (309 at 5985, 75) with its centre 4.8 past the top and 4.4 over it, and clears in GD; Deadlocked's death
        // was 0.3 BEFORE the top. GDLM_WAVEPAST=0 = the head-on test past the end too
        const pastHigh = ENV.GDLM_WAVEPAST !== "0" && (b.up > 0 ? s.x > b.x1 : s.x < b.x0);
        if (slopeLeft(s, b, WSK, m)) continue;
        if (waveFirst && m === "wave" && s.vy < 0 && !(s.dArm > 0) && !pastHigh) {
          const u = slopeTop(b, s.x + 1, 0), u0 = slopeTop(b, s.x, 0);
          if (u !== null && u0 !== null && waveHeadOn(s, ENV.GDLM_WAVESURF === "old" ? u - u0 : Math.sign(b.up) * b.rise, false)) {
            const ki = slopeTop(b, s.x, WSK);
            if (ki !== null && s.y - WSK < ki) { s.dead = true; s.why = "slope"; s.killer = b.o; }
            continue;
          }
        }
        if (slopeRises(w, s, b, m, h, px0)) { lifted = true; continue; }
        if (m === "ufo" && ufoOnto(s, b, h, inp.held)) continue;
        const gdFoot = m === "cube" || m === "wave" || (m === "ufo" && UFO_SLOPE) || (m === "ball" && BALL_FOOT) || LEG_FOOT(m) || SHIP_FOOT(m, s);
        // the same tip holds a cube that lands past the top of a rising slope a falling one comes down from: not before it is over a unit deep,
        // and it stands on the rising slope, whose quarter its jump then takes (Hexagon Force in GD, 2026-12-25, ticks 16817-16819: 0.8 deep
        // and still falling, held at the top the tick after, jump 11.917 = 11.420 + 0.497; the sim landed and jumped a tick sooner at 11.420).
        // GDLM_CUBETIP=0 = the falling slope's end catches it as a block
        // level blocks behind the tip do not carry on from it either (25969464 in GD, tick 4049: a cube landing on them with its box still over the
        // tip, 3.7 deep, is thrown off at 1.989 the tick after). GDLM_CUBETIPFLAT=0 = they do
        if (PINTIP && s.pin > 0) { if (pinTip(s, b, h)) continue; }
        else if (CUBETIP && m === "cube" && !wasSlope) { const k = cubeTip(s, b, h, objs); if (k === 2) tipNow = true; if (k) continue; }
        // the ball too: falling past the top of a rising 45-degree slope it is held there a tick and thrown off at 2.222 (Grave #1 75214901 in GD,
        // 2026-12-25, ticks 5008-5010 and 5075-5077), a level block behind that top or not. GDLM_BALLTIP=0 = no tip for the ball
        if (WAVEDTIP && m === "wave" && s.dArm > 0 && !(wasSlope && s.slopeEdge) && waveDTip(s, b, h, objs)) { tipNow = true; continue; }
        if (tipMode(m, s) && !wasSlope && b.up > 0) {
          const kk = h * Math.tan(Math.atan(b.rise) / 2);
          if (s.x + kk > b.x1 && s.x - h < b.x1 && !carriesOn(objs.filter(q => q.kind === "slope"), b.x1, b.y1, 1, true)) {
            if (onTip(s, b, h)) tipNow = true;
            continue;
          }
        }
        if (SHIPTIP && m === "ship") { const k = shipPeak(s, b, h, objs, wasSlope, sp); if (k === 2) tipNow = true; if (k) continue; }
        if (s.dnS && dnSkip(s, b)) continue;
        let top = slopeTop(b, s.x, gdFoot ? undefined : 15, m === "cube" || m === "ufo" || (m === "ball" && BALL_FOOT) || LEG_FOOT(m) || SHIP_FOOT(m, s) || (m === "wave" && WAVERIDE) ? h : 15), flatTop = false;   // the GD foot rule is measured on the cube only (ball: Hexagon Force's route at block 221 needs the old one)
        // a cube falling onto a falling slope with its foot point still before the slope's high end lands on that end's level
        // (MEASURED 2026-11-26, the auto beat lab's probe log, ticks 2612-2619: it stands there, then falls off and lands
        // on the line); not while it is riding that slope. GDLM_DESC_TOP=0 = the old rule (no landing)
        if (top === null && (descTop(s, m) || miniStep(s, m, b, wasSlope, objs)) && !SLOPE_OLD && b.up < 0 && s.x - h * Math.tan(Math.atan(b.rise) / 2) < b.x0 &&
          !(wasSlope && s.slopeI === b.i) && !(DESCHOLD ? heldTop(s, b) : s.dtI === b.i && s.dtN >= 2)) { top = b.y1; flatTop = true; }
        if (top === null) { if (slopeHead(s, m, b) || slopeBack(s, m, b)) break; if (!wasSlope && !(ENDPEAK && s.mini && b.up > 0 && objs.some(o => o.kind === "slope" && !o.ceil && o.up < 0 && Math.abs(o.x0 - b.x1) < 0.5 && Math.abs(o.y1 - b.y1) < 0.5 && s.x - h * Math.tan(Math.atan(o.rise) / 2) > o.x0))) overPeak(s, b, m, h, py0); continue; }
        if (!waveFirst && m === "wave" && s.vy < 0 && !(s.dArm > 0)) {
          const u = slopeTop(b, s.x + 1, 0), u0 = slopeTop(b, s.x, 0);
          if (u !== null && u0 !== null && waveHeadOn(s, ENV.GDLM_WAVESURF === "old" ? u - u0 : Math.sign(b.up) * b.rise, false)) {
            const ki = slopeTop(b, s.x, WSK);
            if (ki !== null && s.y - WSK < ki) { s.dead = true; s.why = "slope"; s.killer = b.o; }
            continue;
          }
        }
        const slopeV = sp.x * b.rise * b.up / 0.9;
        // over a falling slope's high end (centre before it) the margin is a block top's, 10 (MEASURED 2026-11-26, the auto
        // beat lab's probe log, tick 3786: a spider 15.7 under the end's level falls on and dies, where 17 let it land)
        const endMargin = LAND && b.up < 0 && s.x < b.x0 && ENV.GDLM_SLOPE_END !== "old" ? LAND : C.SNAP + 2;
        // before a rising slope's foot (the foot point short of its low end, so top is the line drawn on below the slope)
        // the slope catches only a player whose feet are within a block top's margin of the foot's level: a cube FALLING
        // past the foot, its feet 14.6 under it, hits the side of the block under the slope (MEASURED 2026-11-28, Evgeni's
        // GDLM auto theme hellgate probe logs, steps 1607 and 4201: the sim lifted it onto the slope, the game killed it).
        // GDLM_SLOPE_FOOT=old = the old catch.
        // The UFO is caught there (Geometrical Dominator in GD, 2026-12-24, tick 14916: falling, feet 11.4 under the foot's level, it was put
        // on the line drawn on before the slope, 4 up). Not with its feet 24.5 under it (snow
        // 137210453, 2026-12-26, tick 8160: it falls on and dies in the block under the slope); the cut between is a guess, the landing
        // margin's 17. GDLM_UFODEEP=0 = however deep; GDLM_UFOFOOT=0 = as the cube
        const belowFoot = underFoot(s, m, h, b);
        const near = nearOf(s, b, m, wasSlope, flatTop, slopeV, px0);   // (a speed portal passed on the way down does not lift it off: Future demoness in GD, 2736. GDLM_SPEEDSTAY=0 = it does)
        if (tunnelDown(s, b, h, top, wasSlope, m)) continue;
        if (SLOPESLOW && b.up < 0 && !flatTop && !s.onSlope && !wasSlope && slowMode(m) && s.vy > slopeV) { if (m === "ball") slowPast(s, b); continue; }
        if (s.pin && pinMode(m) && s.grav === 1 && b.up > 0 && s.y - h < top && s.y - h >= top - endMargin) { s.y = top + h; s.pin = 2; continue; }
        if (m === "cube" && !belowFoot && !wasSlope && b.up > 0 && s.vy > 5 && s.vy <= slopeV + 1e-6 && risesOn(s, h, top, endMargin)) continue;
        if (MINIFOOT && m === "cube" && !belowFoot && !wasSlope && footCatch(s, b, h)) continue;
        if (m === "cube" && !wasSlope && jumpFoot(s, b, h, sp)) continue;
        if (!belowFoot && s.y - h < top + near && s.y - h >= top - endMargin && (s.vy <= Math.max(slopeV, 0) + 1e-6 || flatTop && s.mini && m === "ball" || (TWOSLOPES && m === "cube" && s.onSlope && !wasSlope && b.up > 0 && s.slopeI !== b.i))) {
          s.y = top + h; s.grounded = true;
          // a wave rides a floor slope only while its box is on a D block, its centre h / cos(angle) over the line (its own half in
          // GD's foot rule, not the cube's 15); off the D block it dies on the slope the same tick (full Hellgate in GD, probe
          // 2026-12-23, ticks 6624-6627: 7.07 over a 45-degree line, dead on the first tick clear of the last D block).
          // GDLM_WAVERIDE=0 = the old free ride, 11.2 over the line
          if (m === "wave" && WAVERIDE && offD(s, objs)) { s.dead = true; s.why = "slope"; s.killer = b.o; continue; }
          if (waveY !== null && b.up < 0) waveTop = b.y1;
          if (flatTop) { if (TOPCARRY && b.dyn) standTop(s, b, body); topHeld(s, b); }   // held two ticks at that level, then it falls off
          else if (m === "ship" && tunnelOn(s, b)) { }
          else if (!SLOPE_OLD && (m === "cube" || m === "wave" || (m === "ufo" && UFO_SLOPE) || (m === "ball" && BALL_FOOT) || LEG_FOOT(m) || SHIP_FOOT(m, s))) { s.onSlope = true; s.vy = climbV(m, s, b, inp.held, wasSlope ? vyMoved : s.vy, slopeV); s.slopeRise = b.rise * b.up; s.slopeI = b.i; if (DNEXT && dnMode(m) && dnSize(s, m) && s.grav === 1) dnMark(s, b); if (m === "wave" && b.up > 0) alongWave(s, yMoved, vyMoved); if (SINKSLOPE) standOn(s, b); }
          else if (top < b.y1 - 1e-6 || b.up < 0) { s.onSlope = true; s.vy = slopeV; } else s.vy = 0;
        } else if (s.y - h < top - (SLOPESIDE ? endMargin : C.SNAP + 2)) {
          const i = C.INNER / 2;
          // GD pushes a player deep in a slope up onto it (PlayerObject::collidedWithSlopeInternal: below the slope's line it
          // is set on the line, clamped to the slope box's top + half its height); only its upright side is a wall, met when the
          // player's centre is still before it (preSlopeCollision). Ladder starts lab in GD, 2026-12-13: keep it moving's cube
          // starts inside a flipped 22-degree slope, goes 30 up in one tick and rides down. GDLM_SLOPEPUSH=0 = the old kill.
          // With his middle not over it yet he dies at its low end too (Portal #3 93878047 in GD, 2026-12-28, 2517: a cube 0.9 before the foot, 3.1 under it; snow 137210453, 8165: a UFO
          // 6.9 before it, 27.7 over). GDLM_PUSHFOOT=0 = pushed up there
          if (m !== "wave" && pushedUp(s, b) && ov(s.x - i, s.x + i, s.y - i, s.y + i, b)) {
            s.y = Math.min(top, b.y1) + h; s.grounded = true; s.onSlope = true; s.vy = Math.min(s.vy, slopeV); s.slopeRise = b.rise * b.up; s.slopeI = b.i; continue;
          }
          if (ov(s.x - i, s.x + i, s.y - i, s.y + i, b)) { if (HSLOPE && s.hArm > 0 && (m === "cube" || m === "robot" || m === "spider")) continue; s.dead = true; s.why = "slope"; s.killer = b.o; }
        }
      }
    }
    if (waveAlong !== null && s.vy === -1e-3) s.vy = waveAlong;
    if (tpNow && !s.dead && s.grav === tpGrav) { s.y = yMoved; s.vy = vyMoved; s.grounded = false; s.onSlope = false; landedOn.length = 0; }
    // in GD's own order: GJBaseGameLayer::checkCollisions gathers the solids section by section (100-unit x sections by the
    // object's x, left to right; inside one, by uniqueID = level-string order) and collides them LAST FIRST. So on a landing
    // across two blocks the right / later one is compared with the take-off block, and the one GD remembers for the next
    // jump is the left / earlier one (Stereo Madness 3195|3225 -> 3195, take-off 5325|5355 -> 5325, landing 5445|5475
    // compares 5475: neither snaps, as in the game)
    // GD's box test counts touching edges, so a cube standing across two blocks lands on both (ours lands on one: the
    // second only touches once y is set): add every solid whose top is the feet and whose x span meets the player's
    // ...and since it goes through them one after another, a cube set on a low line is tried with its new height on the ones that come after:
    // two thin lines 6 apart on one spot, the lower one later in the level string, a cube 7 under the lower top: GD stands him on the UPPER
    // one the same tick (151071450 in GD, 2026-12-25, tick 3555: y 189 where the sim had 183). GDLM_STACKLAND=0 = one landing a tick
    if (FLY[m] && !s.dead) stackFly(s, m, h, body);
    if (STACKLAND && landedOn.length && !s.dead && s.grounded && LAND) {
      let last = landedOn.length > 1 ? landedOn.slice().sort(bySec)[landedOn.length - 1] : landedOn[0];
      for (const b of body) if (b.kind === "solid" && !b.oneway && !landedOn.includes(b) && bySec(last, b) < 0 && touching(s, b)) {
        const f = feetOf(s, h), over = s.grav === 1 ? b.y1 - f : f - b.y0;
        if (over > 0 && over <= LAND) { s.y = s.grav === 1 ? b.y1 + h : b.y0 - h; standOn(s, b); landedOn.push(b); last = b; }
      }
    }
    if (landedOn.length && !s.dead) {
      const f = feetOf(s, h), k = halfOf(s);
      for (const b of body) if (b.kind === "solid" && !landedOn.includes(b) && b.x0 <= s.x + k && b.x1 >= s.x - k &&
        Math.abs((s.grav === 1 ? b.y1 : b.y0) - f) < 1e-6) landedOn.push(b);
    }
    if (LOWFIRST && m === "cube" && landedOn.length && !s.dead && s.grounded && vyMoved * s.grav < -1) lowFirst(s, h, body, landedOn, yMoved);
    if (landedOn.length > 1) landedOn.sort(bySec);
    // a cube that rode a slope keeps no jump-snap memory: run off a slope's top onto a block level with it, GD does not snap x
    // to the block it last landed on before the slope (GDLM 120 random tower GD run 2, 2026-12-20: tick 35479, the sim moved
    // 2.3 units, the game 1.3; the one unit grew into a ship 14 units low at a saw 30 s later). GDLM_SLOPESNAP=old = the old rule
    if (wasSlope) slopeMem(s);
    const xPreSnap = s.x;
    const stood = LOWLAND && landedOn.length > 1 ? stoodOn(s, landedOn) : landedOn;
    let on; for (const o of stood) if (!SNAPOFF || s.x === xPreSnap || (o.x1 >= s.x - h && o.x0 <= s.x + h)) { applySnap(w, s, o); on = o; }
    if (s.hArm > 0 && on && m === "cube" && !s.dead) headLate(w, s, body, h, on);
    let sized = null; if (!s.dead) for (const b of rest) {
      // a secret coin: its bit (the coin's object index among the level's coins, coinBit) goes into s.coins on touch
      if (b.coin) { const k = coinBit(w, b); if (k >= 0 && !((s.coins || 0) & (1 << k)) && touching(s, b)) s.coins = (s.coins || 0) | (1 << k); continue; }
      if (spent(s, b)) continue;
      if (s.spT > s.tick && (SPIDERSAFE || b.kind !== "hazard")) continue;
      if (b.kind === "hazard") {
        let hitIt = HAZEDGE && !b.r && !b.obb ? touchingEdge(s, b) : touching(s, b); if (sized) hitIt = oldSize(s, b, h, sized, hitIt);
        if (hitIt && b.obb && !b.r) hitIt = spikeMet(s, b);
        if (hitIt && b.r) hitIt = sawMet(w, s, b);
        if (hitIt) { s.dead = true; s.why = b.r ? "saw" : "spike"; s.killer = b.o; break; }
      }
      else if (b.kind === "modifier") { if (modMet(s, b, yMoved)) modHit(w, s, b); }
      else if (b.kind === "unsupported") { if (touching(s, b)) { s.dead = true; s.why = b.d.what + " is not simulated yet"; s.killer = b.o; break; } }
      else if (b.kind === "orb") { if (s.ring && (!flyHold || s.mpI !== undefined && portalOrb(s, b)) && orbTouchP(w, px0, py0, rot0, s, b)) useOrb(w, s, b); }
      // a pad at a teleport portal's exit is not touched on the teleport tick (Deadlocked in GD, probe play 2026-12-12, tick
      // 2580: the yellow pad under the -90 portal's exit fired a tick after the sim's). GDLM_TPPAD=old = the same tick
      // ...nor a gravity portal there (Fingerdash in GD, probe play 2026-12-12, step 4711: the normal-gravity portal at the 747's
      // exit flipped the cube a tick after the teleport)
      // ...unless GD's collision loop meets it AFTER the portal (Water #4 in GD, ladder starts lab 2026-12-13: the blue pad at
      // its 747's exit, later in the level string and in the same 100-unit section, flipped the cube on the teleport tick).
      // GJBaseGameLayer::collisionCheckObjects walks the x sections round the player's pre-teleport x (one list per section,
      // in object order) and tests each later object with the teleported rect; an earlier one, or one in a section outside
      // that range, waits a tick. GDLM_TPORDER=0 = always a tick later (the 12-12 rule).
      // Speed, mode and size portals wait the same way (35280911 in GD, 2026-12-25, tick 582: the 0.5x portal at the exit, one section before the
      // 747, slowed the cube a tick later). GDLM_TPWAIT=0 = at once
      // ...but one it touched already from where it was before the teleport is taken on that tick, being met first (Inferno #3 75603568 in GD, 7107: wave and
      // mini at the exit, the 3x portal it reaches only from there a tick later). GDLM_TPWAS=0 = that one waits too
      else if (s.tpAt === s.tick && s.tick != null && tpWaits(w, s, b)) continue;
      // a pad that only the cube just grown by a size portal reaches is taken a tick later, from the floor (151575889 in GD, 2026-12-25, tick
      // 1654, the same in three plays). GDLM_GROWPAD=0 = the same tick
      else if (GROWPAD && b.kind === "pad" && s.grew && !touching(Object.assign(clone(s), { mini: true }), b)) continue;
      // ...nor one that only the cube reaches which a wave has just become, its box being the wave's yet (Inferno #3 75603568 in GD, 7290: 8.3 off the
      // pad as the cube portal took it, thrown at 7291). GDLM_WAVEPAD=0 = the same tick
      else if (spiderBox(s, b, m)) continue;
      else if (WAVEPAD && b.kind === "pad" && m === "wave" && s.mode !== "wave" && !(MODECELL && laterCell(s, b)) && !touching(Object.assign(clone(s), { mode: "wave" }), b)) continue;
      else if (b.kind === "pad") { const sp1 = spMeets(w, s, b); if (sp1 < 0) continue; const shipAt = PADSHIP && m === "ship" && s.mode === m && s.grounded && !s.onSlope && !wasSlope && s.y !== yMoved - carried ? yMoved - carried : null;
        if ((sp1 || (shipAt !== null ? touching(Object.assign(clone(s), { y: shipAt }), b) : padTouch(s, b) || (PADFIRST && m === "cube" && s.grounded && !s.wasG && !s.onSlope && s.mode === m && s.y !== yMoved && underPad(s, b, yMoved, xPreSnap)))) && padHit(s, b)) {
        // a pad touched on the tick the cube also lands on a block: GD takes the pad first, so the landing never snaps it up
        // (MEASURED 2026-11-26, the auto beat lab's probe log, tick 3283: y stays 0.55 inside the block's top, then 16 up);
        // GDLM_PADLAND=old = the old order
        const gPad = s.grav, padBall = m === "ball" && BALLPAD || m === "robot" && ROBOTPAD;   // the ball too, and off a blue pad (gravity already turned): the same main level runs. GDLM_BALLPAD=0 = old
        const landed = !sp1 && (m === "cube" || padBall) && s.grounded && !s.wasG && !(PADONSLOPE && s.onSlope) && ENV.GDLM_PADLAND !== "old" && (PADFIRST || Math.abs(s.y - yMoved) < 10), yl = s.y;
        const ufoSat = m === "ufo" && s.wasG && ENV.GDLM_PADLAND !== "old" && Math.abs(s.y - yMoved) < 1;
        // the same for a cube standing on the ground or a block: auto beat 2's probe log, tick 4582, a pink pad from the
        // ground moves the cube 0.048 down on the launch tick (one gravity step at vy 0), so it later grazed a yellow pad
        // the sim missed by 0.03. GDLM_PADSIT=old = the cube keeps its y.
        const cubeSat = (m === "cube" || padBall) && s.wasG && ENV.GDLM_PADLAND !== "old" && ENV.GDLM_PADSIT !== "old" && Math.abs(s.y - yMoved) < 1 && !onFloor(s) && !(FLOORPAD && s.grav === 1 && s.y === h) || (tpNext || orbSat(s, m, orbNow)) && s.grounded && Math.abs(s.y - yMoved) < 1;
        padSized(w, s, b);
        if (b.d.act === "spider") spiderPadLand(w, s, yl, b);
        if (shipAt !== null && s.mode === "ship" && s.vy * gPad > 0 && s.y === yl) roofPush(w, s, body, h, shipAt);
        // nor does a moved block that came down on a jumping cube's feet put it on its top on the tick a pad there throws it: the pad is taken first
        // (27786218 in GD, 2026-12-26, tick 1793: upside down, a blue pad under the block, 9.87 lower without). GDLM_PADLIFT=0 = on the block first
        if (PADLIFT && lifted && s.y === yl) { s.y = yMoved; lifted = false; }
        // a pad taken on the tick a slope would launch the player wins: no launch after it, and no
        // gravity on that tick (ball, blue: 34851342 tick 8367; cube, pink: 57871639 tick
        // 6894, yellow: 34447420 tick 14509, in GD, 2026-12-25). GDLM_PADEDGE=0 = the launch replaces the pad's throw
        const offEdge = PADEDGE && s.slopeEdge && s.used[s.used.length - 1] === b.i; if (offEdge) s.slopeEdge = false;
        // a ball a pad throws off its ceiling has no coyote tap left, on the very next tick (as the orb's throw in Blast Processing, above; player 2
        // of 27786218 in GD, 2026-12-25, tick 6937: a pink pad on the press's tick, no flip). GDLM_PADOG=0 = one tick more
        if (PADOGCUBE && s.og && s.mode === "cube") s.og = false;
        if (PADOG && s.og && s.mode === "ball" && (BLUEOG || s.vy * s.grav > 0)) s.og = false;
        // a UFO sitting on a block launched by a pad keeps that tick's gravity step too (v11 probe log, tick 851: 0.023 under
        // the top, then up)
        if (!offEdge) padFrom(w, s, b, m, landed || ufoSat || cubeSat, cubeSat, yl, yMoved, carried, gPad, wasSlope ? py0 + (vyMoved - vy0) * C.DTS : null, vy0);   // off an edge the slope's own step stays
        // ...nor snaps it sideways: Back On Track in GD (probe play 2026-12-12, tick 8922) took a yellow pad on the tick it met a
        // block's corner and kept its x; the sim's jump snap moved it 0.448 ahead, a tick early off the next ledge, and it died.
        // GDLM_PADSNAPX=old = the old snap
        if (landed && s.vy * s.grav > 0 && ENV.GDLM_PADSNAPX !== "old") s.x = xPreSnap;
        // ...and a pad that turns gravity under a ceiling stands him on it the same tick, since the blocks come after the pad (151071450
        // in GD, 2026-12-25, tick 1053: a blue pad with a block 3.8 into the cube's head, level on it at once). GDLM_PADFLIPLAND=0 = a tick later
        if (PADFLIPLAND && LAND && m === "cube" && s.mode === m && s.grav !== gPad && !s.grounded && !s.dead && s.vy * s.grav <= 0) flipStands(w, s, h, body); } }
      else if (b.kind === "speed") { if (touchingT(s, b)) speedPortal(s, b); }
      else if (b.kind === "mode") { if (touchingT(s, b)) { if (s.ring && b.d.mode !== s.mode) orbBefore(w, s, rest, b); s.used.push(b.i); const g0 = s.grounded && s.wasG; if (b.d.mode !== s.mode) { s.mpC = s.tick * 1e8 + cellOf(b); s.mpI = b.i; } enterMode(s, b); thornMode(s, objs); if (s.dead) break;
        // a ball rolling into a spider portal: GD takes the portal before the floor, and the smaller spider (13.5) no longer
        // reaches it, so this tick's gravity step stays (GDLM 120 v10, tick 32381: y -0.029, vy -0.129). GDLM_SHRINKFALL=0 = a tick later
        // A cube too (141079854 tick 3057, 151677971 tick 2309 in GD: y -0.049, vy -0.216). GDLM_SHRINKCUBE=0 = the ball only
        if (s.mode === "spider" && m !== "spider") shrunk(s, m, yMoved, vyMoved, objs, g0);
        // a spider standing on a block when it turns into the taller cube is stood up on it the same tick (152343286 tick 5867, 29416734 tick
        // 5437 in GD, 2026-12-25), on the band's floor a tick later (152430888, 15020). GDLM_CUBESTAND=0 = always a tick later
        if (g0 && CUBESTAND && m === "spider" && s.mode === "cube" && !s.onSlope && Math.abs(s.y - yMoved) < 1) standTaller(s, h, body);
        // a robot standing on something when it turns into a cube is a standing cube: with the button held it jumps the very next tick, at full speed (141079854
        // tick 2341, 26618473 tick 3590, 35280911 tick 17418 in GD, 2026-12-25). GDLM_ROBOTCUBE=0 = it lands first and jumps a tick later
        if (g0 && m === "robot" && s.mode === "cube" && ROBOTCUBE) { s.grounded = true; s.wasG = false; } shipUnder(s, m, body); } }
      else if (b.kind === "gravity") { if (touchingT(s, b)) { s.used.push(b.i);
        // a cube standing on the ground when it takes a gravity portal keeps that tick's gravity step (moved down by it, vy then
        // halved by the flip): the landing never puts it back (MEASURED 2026-11-26, the auto beat lab's probe log, ticks
        // 2675-2697: y -0.024 at the next frame, vy 0.108 up); GDLM_FLIPGND=old = the old rule (vy 0)
        // the spider too (GDLM 120 v10, tick 35293, off a ceiling: y +0.029, vy +0.065; v8's log tick 39378 the same).
        // GDLM_FLIPSPIDER=0 = the spider starts from vy 0
        if ((m === "cube" || (m === "spider" && ENV.GDLM_FLIPSPIDER !== "0") || (m === "robot" && FLIPROBOT && !s.onSlope && s.cslXe === undefined && !rodeCeil && Math.abs(s.y - yMoved) < 1)) && (s.wasG || tpNext) && ENV.GDLM_FLIPGND !== "old" && !onFloor(s) && !hFlip(s) && !rodeDown(s, m) && (s.grav === 1 ? vyMoved < 0 : vyMoved > 0)) { s.y = yMoved; s.vy = vyMoved; }
        turnedBy(s, b, m); } }
      else if (b.kind === "teleport") { if (!TP_FIRST) teleportsOf(w, s, b); }
      else if (b.kind === "dual") { if (touchingP(s, b)) { s.used.push(b.i); const was = DUALKEEP && s.dualReq === 1; s.dualReq = b.d.dual ? 1 : -1; if (b.d.dual) { if (!was) s.portalY = b.o.y; if (!s.p2) s.dualFree = DUALFREE && !!b.o.props && String(b.o.props[111]) === "1" || stillDual(w, s); } else soloPortal(s, b.o); } }
      else if (b.kind === "size") { if (touchingT(s, b)) { s.used.push(b.i); sized = b; if (s.mini !== b.d.mini) { const up = s.mini && GROWSTAND && ((m === "cube" && s.wasG) || (GROWSHIP && m === "ship")) && s.mode === m && s.grounded && !s.onSlope && Math.abs(s.y - yMoved) < 1 && !(m === "cube" && growsLater(s, b, h, objs));
        if (s.mini) { s.grew = true; grownBy = b; } s.mini = b.d.mini; s.act = b.d.name;
        // a cube standing on something when it grows is stood on it at its new height the same tick, since the solids come after the portal
        // (151575889 in GD, 2026-12-25, tick 1654: 129 -> 135 at once). GDLM_GROWSTAND=0 = a tick later
        if (up) { s.y += s.grav * (15 - h); s.vy = 0; } } } }
    }
    if (s.mode !== m && !s.dead) hazLast(s, rest);
    if (m === "wave" && !s.dead) waveBecame(s, py0, body, sp, objs), waveBigPush(s, objs);
    rodeCeil = leaveCeil(s, m, sp, rideT, h, resized, rodeCeil, yMoved, vyMoved);
    if (s.cslXe !== undefined) ceilFlat(w, s, objs, h);
    if (s.udL) udLeave(s, m, px0);
    if (s.buT) ballUpOff(s, sp); if (m === "ball" && s.mode === m && s.act === "tap") flipEnd(s, sp, h, objs);
    if ((s.udS || s.dnS || s.shS) && lineOn(s, m, sp, inp, px0)) rodeCeil = true;
    if (!rodeCeil && (s.cslXe !== undefined || s.cslEdge !== undefined)) { if (s.act === "tap") tapOff(s, m, sp, rideT, grav0); s.cslXe = undefined; s.cslY0 = undefined; s.cslEdge = undefined; }
    // the tick after the top: the launch, whatever the player lands on in that tick (a block level with the top)
    if (s.najArm > 0) najLand(s, inp); if (s.popT) rampPop(w, s, yMoved, sp, m, py0);
    if (rise0 && steepOff(s, m, sp, rise0, rideT, yMoved) || ufoPeak(s, m, sp, rideT, px0, py0, objs, h)) { }
    else if (s.slopeEdge && !s.onSlope) { s.slopeEdge = false; if ((m === "cube" || (m === "ufo" && UFO_SLOPE) || (m === "ball" && BALL_FOOT) || LEG_FOOT(m) || (m === "ship" && (SHIPTIP || SHIPFOOT) || swingFoot(m, s))) && !s.dead) { if ((m === "ufo" || SLOPETIME) && s.slopeI !== undefined && Math.abs(s.y - yMoved) < 1) s.y = yMoved;   // the launch tick keeps its gravity step, a block level with the top does not hold it (8 of 8 in the v10 run)
      s.vy = SLOPETIME ? s.grav * launchOff(s.slopeRise || 1, rodeSp(s, sp), rideT, m) : s.grav * slopeLaunch(s.slopeRise || 1, sp) * (m === "ufo" ? (s.mini ? UFO_MINI_LAUNCH : 1) : s.mini && !MINI_LAUNCH_OLD ? MINI_LAUNCH : 1) * (m === "ball" ? BALL_LAUNCH : 1); s.grounded = false; topOff(s, m, vyMoved); } }
    else if (s.slopeEdge && s.onSlope && !wasSlope && !tipNow && !(turnedS === s && turnedT === s.tick)) s.slopeEdge = false;
    if (m === "cube" && (rideT > 1 || s.tipT === s.tick - 2) && s.y === py0) udThrow(s);
    if (PORTALHEAD && m === "cube" && s.mode === "ship") portalHead(s, objs);
    if (PORTALFEET && m === "wave" && s.mode === "ufo") portalFeet(s, objs); else if (m === "wave" && s.mode === "cube") waveTurned(s, objs, yMoved);
    const thr = s.grav === 1 ? thrU : thrD; s.thr = thr;
    if (thr0 !== undefined && !s.dead) throwOff(s, thr0, thr || 0);
    if (s.pin) pinStep(s); if (s.bpT !== undefined) postThrow(s);
    if ((s.bdE !== undefined || ballPast(s, m, objs, px0, py0)) && s.bdT !== s.tick) ballOff(s, sp, w);
    if (s.flC === -1) flOff(s);
    s.slT = padAnew(s, m) ? undefined : rideTime(s, m, rideT, rodeCeil, yMoved, sp);   // a mode portal on the slope does not end the ride (v10, tick 29490: cube 7 ticks + ball 9 = 16)
    if (s.slT === undefined) s.slMini = undefined;
    turnOf(s, m, sp, px0, py0, grav0, inp.press, w); s.rollVy = s.vy; if (ROLLSPEED && SPEEDS[s.sp] !== sp) rollAgain(s, m);
    orbSpin = jumpS = null; ballBy = null;
    if (s.used.length > 8) s.used = usedNear(w, s, (s.x - px0 > 30 ? px0 : s.x) - 80);   // after a teleport ahead its own portal stays in the list for this tick (skipCheck reads it: TowerOfSkill 5's last door)
    if ((w.base || w).needCoins || (w.base || w).coinGates) coinsMissed(w, s);
    if (s.y > w.skyY || s.y < -300 || farOut(s, py0)) { s.dead = true; s.why = "sky"; }
    if (s.x >= w.endX - ENDCUT && !s.dead) s.done = true;
    s.tick++;
    return s;
  }

  // a heavy job may be asked to give its slot back (tools/heavy.js: pause / yield); the solver and every replay offer it
  // here: a pause waits in place and goes on with nothing lost. In the browser there is no globalThis.gdlmYield.
  const yieldNow = () => { const f = typeof globalThis !== "undefined" && globalThis.gdlmYield; if (f) f(); };
  const NONE = { press: false, held: false };
  function idle(s) { return s.dashing ? { press: false, held: true } : NONE; }
  const PRESS = { press: true, held: true };
  const RELEASE = { press: false, held: false };

  // how long a run may last: the level's length at 0.5x and 5 s; a level that turns its gameplay (2900) goes up, down and
  // back over the same x, so it gets three times that, or one length per turn (a tower that folds back once a floor)
  function maxTicksOf(w) {
    const b = w.base || w, q = b.trig && b.trig.queue;
    // a level with 2902 portals may send the player back in x: one more length per portal (a same-side tower goes back once a floor)
    if (b.nTp2 === undefined) b.nTp2 = b.objects.filter(o => o.id === 2902).length;
    return Math.ceil((b.endX / (SPEEDS[0].x * 60) + 5) * C.TPS) * ((q && q.rots.length ? Math.max(3, q.rots.length + 1) : 1) + b.nTp2);
  }
  // Replay input events: [{tick, type: "press"|"release"}]; a plain number = a tap at that tick.
  // o.until: stop at that tick (a check that only asks about one spot); the result then says partial: true
  // o.from: the path holds only the states from that tick on (path[0] is tick `from`): a check that runs a long level a
  // thousand times and looks at one spot copies nothing it will not read
  function run(w, events, o) {
    envFresh();
    yieldNow();
    const ev = new Map(), ev2 = new Map();   // ev2: player 2's button (an event with p2: true; GDLM_ROOMS touch triggers)
    for (const e of events || []) {
      if (typeof e === "number") { ev.set(e, "press"); if (!ev.has(e + 1)) ev.set(e + 1, "release"); }
      else if (e.p2) ev2.set(e.tick, e.type);
      else ev.set(e.tick, e.type);
    }
    const s = startState(w), path = [clone(s)];
    let held = false, held2 = false;
    const max = maxTicksOf(w), stop = o && o.until < max ? o.until : max, verdict = !!(o && o.verdict), asGame = !!(o && o.asGame) && ENV.GDLM_SPIDERNOW !== "0";   // (the options: lib/runcache.js)
    // How high GD lets a player go: node y 2790 (2700 over the ground) in a level without "dynamic level height" (kA37), however low its objects end:
    // Time #2 (32614529) fell up from tick 3300 and died at 2700.93 on 4260, alive at 2697.56. Only a recorded play is replayed that way: a search
    // keeps the lower sky (300 above the highest object), so it never finds a route up there. GDLM_SKYGD=0 = that sky for all
    const sky0 = w.skyY, skyGD = asGame && ENV.GDLM_SKYGD !== "0" && isFinite(sky0) && !/(?:^|,)kA37,1(?:,|;|$)/.test(w.header || "");
    if (skyGD) w.skyY = 2700;
    try { while (!s.dead && !s.done && s.tick < stop) {
      const e = ev.get(s.tick);
      let press = false;
      if (e === "press") { press = true; held = true; }
      if (e === "release") held = false;
      const e2 = ev2.get(s.tick);
      if (ev2.size && w.twoPlayer) {   // a two-player level and a route with both buttons (lib/dual.js OWN2)
        const p2press = e2 === "press"; if (p2press) held2 = true; if (e2 === "release") held2 = false;
        step(w, s, { press, held, own2: true, p2press, p2held: held2, spNow: asGame && e === undefined && ev.get(s.tick + 1) === "press", p2spNow: asGame && e2 === undefined && ev2.get(s.tick + 1) === "press" }); }
      else if (e2 || held2) { const p2press = e2 === "press"; if (p2press) held2 = true; if (e2 === "release") held2 = false;
        step(w, s, { press, held, p2press, p2held: held2 }); }
      else step(w, s, { press, held, spNow: asGame && e === undefined && ev.get(s.tick + 1) === "press" });
      if (!verdict) path.push(clone(s));
    } } finally { w.skyY = sky0; }
    const res = { path, dead: s.dead, done: s.done, why: s.why, killer: s.killer, end: clone(s) };
    if (stop < max && !s.dead && !s.done) res.partial = true;
    if (verdict) { delete res.path; res.ticks = s.tick + 1; }
    else if (o && o.from > 0) res.path = path.slice(o.from);
    return res;
  }

  // ---- solver ----
  // Fewest presses. Each action is placed in the middle of its window: the run of steps
  // where doing it still beats the level with the same number of presses.
  function solve(w, opts) {
    ENV = envSnap();
    const limit = (opts && opts.maxStates) || 3000000;
    const memo = new Map();
    let far = null, states = 0;
    const key = s => [s.tick, Math.round(s.y * 2), Math.round(s.vy * 4), s.grav, s.sp, s.dashing ? 1 : 0,
                      s.grounded ? 1 : 0, s.lb > 0 ? s.lb : 0, s.hDead ? 1 : 0, s.used.filter(i => fwOf(w, s).objects[i].x > s.x - 40).join("."), D.dualKey(s.p2), s.hd || 0, s.ch || 0, COINKEY(w, s), s.it ? JSON.stringify(s.it) : ""].join(":");
    const canPress = (s) => {
      if (s.grounded) return true;
      const fw = fwOf(w, s);
      for (const b of nearDyn(fw, s, near(fw, s.x, s.y))) if (b.kind === "orb" && (!s.used.includes(b.i) || multiOf(b)) && orbTouch(s.x, s.y, s.rot, s, b)) return true;
      return false;
    };

    const trail = [];
    function cost(s0) {
      const s = clone(s0), chain = [];
      let tail = Infinity;
      for (;;) {
        if (++states > limit) throw new Error("solver gave up: too many states");
        if ((states & 4095) === 0) yieldNow();
        if (s.done) { tail = 0; break; }
        if (s.dead) { if (!far || s.x > far.x) { far = clone(s); far.trail = trail.slice(); } break; }
        const p = canPress(s), r = s.dashing;
        if (p || r) {
          const k = key(s);
          if (memo.has(k)) { tail = memo.get(k); break; }
          chain.push({ s: clone(s), k, p, r });
        }
        step(w, s, idle(s));
      }
      for (let i = chain.length - 1; i >= 0; i--) {
        const c = chain[i];
        if (c.p) { const j = clone(c.s); step(w, j, PRESS); trail.push({ tick: c.s.tick, type: "press" }); tail = Math.min(tail, 1 + cost(j)); trail.pop(); }
        if (c.r) { const j = clone(c.s); step(w, j, RELEASE); trail.push({ tick: c.s.tick, type: "release" }); tail = Math.min(tail, cost(j)); trail.pop(); }
        memo.set(c.k, tail);
      }
      return tail;
    }

    let s = startState(w);
    const total = cost(s);
    if (total === Infinity) return { ok: false, clicks: [], trail: far && far.trail, dieAt: far, why: far && far.why, killer: far && far.killer, states };
    const clicks = [];
    let need = total, guard = 0;
    while (guard++ < 500) {
      const t = clone(s), good = [];
      let finished = false;
      for (;;) {
        if (t.done) { finished = true; break; }
        if (t.dead) break;
        if (canPress(t)) { const j = clone(t); step(w, j, PRESS); if (1 + cost(j) === need) good.push({ kind: "press", s: clone(t), after: j }); }
        if (t.dashing) { const j = clone(t); step(w, j, RELEASE); if (cost(j) === need) good.push({ kind: "release", s: clone(t), after: j }); }
        step(w, t, idle(t));
      }
      if (need === 0 && finished && !good.some(g => g.kind === "release")) break;
      if (need === 0 && finished) break;
      if (!good.length) break;
      let hi = good.length - 1, lo = hi;
      while (lo > 0 && good[lo - 1].kind === good[hi].kind && good[lo - 1].s.tick === good[lo].s.tick - 1) lo--;
      const pick = good[Math.floor((lo + hi) / 2)];
      clicks.push({ type: pick.kind, tick: pick.s.tick, lo: good[lo].s.tick, hi: good[hi].s.tick, x: pick.s.x,
                    act: pick.kind === "press" ? pick.after.act : "release",
                    ms: Math.round((good[hi].s.tick - good[lo].s.tick + 1) / C.TPS * 1000) });
      if (pick.kind === "press" && !pick.after.dashing) clicks.push({ type: "release", tick: pick.s.tick + 1, auto: true });
      s = pick.after;
      if (pick.kind === "press") need--;
    }
    const events = clicks.map(c => ({ tick: c.tick, type: c.type }));
    return { ok: true, clicks: clicks.filter(c => !c.auto), events, states };
  }

  // ---- sweep solver ----
  // Goes forward one step at a time keeping every distinct state (merged into small buckets of
  // height and speed), trying hold and release at each frame boundary (every 4 steps = 60 fps;
  // the user has "Click Between Steps" off). Works for every mode, uses no recursion, and its
  // answer is an exact replay (merging only drops near-duplicates). Fewest presses wins.
  // A TRAP PORTAL (2026-11-25, Dash): a portal every route that takes it dies after is not a requirement either. Dash's 1x
  // speed portal at x 2745 (beside the cube portal) slows a cube that then meets spikes a move trigger lowers into its
  // lane 700 units on; at 3x it passes first. gdsolver's real-game plan goes under that portal too. So when the strict
  // sweep (no portal skipped) finds no way, the sweep runs again ranking skips last (allowSkips): a route found then
  // is kept, and the portals it passes untaken are named in trapSkips -- the no-skip checks take them as known
  // (skipCheck's ignore). opts.noTraps: the strict answer only.
  // portals of one effect stacked at one x, TRANSITIVELY (2026-11-29, Deadlocked's three slanted 0.5x portals at x 27399 /
  // 27421 / 27429: 27399 and 27429 are 30 apart, so a pairwise "< 30" left 27399 out of the stack the route took at 27429 and
  // skipCheck called a clean route a skip). near(b, c): the pair rule; the stack is every portal reachable by it.
  // A FORK (2026-12-02, FINAL DESTINATION -- a 2013 Top 1 -- at block 985): two portals of DIFFERENT effects in one
  // column, each in its own opening of a wall (a ship portal in the low gap, a cube portal in the high one): the player
  // picks a way, and taking one passes the other. So portals at one x (centres under 20 apart) with a solid lying between
  // their boxes are one requirement too, like a stack. G: stackGroups' groups, merged in place (every member of a merged
  // group points to the same list).
  function forkGroups(w, P, G) {
    const cx = b => (b.x0 + b.x1) / 2, solids = w.items.filter(b => b.kind === "solid");
    for (let k = 0; k < P.length; k++) for (let m = k + 1; m < P.length; m++) {
      const a = P[k], b = P[m]; if (Math.abs(cx(a) - cx(b)) >= 20 || G[k] === G[m]) continue;
      // a solid across the column between their centres (a portal's box is taller than the gap it sits in: FINAL
      // DESTINATION's portals overlap the wall's blocks by 13 units each side)
      const cy = b => (b.y0 + b.y1) / 2, lo = cy(a) < cy(b) ? a : b, hi = lo === a ? b : a, x = (cx(a) + cx(b)) / 2;
      if (cy(hi) - cy(lo) < 45) continue;
      if (!solids.some(s => s.x0 <= x && s.x1 >= x && s.y0 >= cy(lo) && s.y1 <= cy(hi))) continue;
      const merged = [...new Set(G[k].concat(G[m]))].sort((p, q) => p - q);
      for (const i of merged) G[i] = merged;
    }
    return G;
  }
  function stackGroups(P, eff, near) {
    const g = P.map(() => null);
    for (let k = 0; k < P.length; k++) { if (g[k]) continue; const comp = [k], seen = new Set([k]);
      for (let q = 0; q < comp.length; q++) for (let m = 0; m < P.length; m++) if (!seen.has(m) && eff(P[m]) === eff(P[comp[q]]) && near(P[m], P[comp[q]])) { seen.add(m); comp.push(m); }
      for (const m of comp) g[m] = comp; }
    return g;
  }
  function solveSweep(w, opts) {
    ENV = envSnap();
    opts = opts || {};
    // opts.coarse: coarse to fine (Evgeni 2026-11-29: "start with some not that per frame search ... if not backtrack to
    // lower grained"). The button may change only every 40 ticks (10 frames), then 8, then the full 4-tick sweep, each only
    // if the coarser one finds no way. GDLM 78: K40 11.8 s, K8 258 s, K4 357 s, all clear; the human plan re-times every
    // press after, so the coarse route is only its start (tools/sweepgrain.js, PERF.md "Sweep grain").
    if (opts.coarse && !opts.every) {
      // where the coarse pass dies, a fine zone (every frame) from ZB before the death to ZA after it, and the coarse pass
      // again; up to opts.refine (8) times, a zone widened when it dies inside one, each rerun carried on from the last save
      // before the change (opts.snaps / resume), so the backtrack stays local and cheap (Evgeni 2026-11-29 on Deadlocked: "we straight go down from
      // 10->1?" -- it used to give up after 4 rounds and re-solve the whole level every 2 frames, then every frame).
      // Then the plain ladder.
      const ZB = 600, ZA = 150, zones = []; let last = null, snaps = [], changeX = null, bailX = null;
      // bigger merge buckets too (~2x: PERF.md), and only the 16 calmest flying states kept outside the fine zones
      // (flyCap; ~2x again on GDLM 78 / 44 / 73: PERF.md "Flying, the calmest corridor")
      const c0 = Object.assign({ loose: true, flyCap: 16, aim: ENV.GDLM_AIM ? (ENV.GDLM_AIM === "line" ? "line" : true) : undefined }, opts, { coarse: false, every: 40 });
      for (let i = 0; i <= (opts.refine != null ? opts.refine : 8); i++) {
        // carry on from the last save before the zone that changed (none on the first round or after the cap drop)
        const from = changeX == null || ENV.GDLM_NORESUME ? null : snaps.filter(q => q.maxX < changeX - 30).pop() || null;
        const kept = from ? snaps.filter(q => q.t <= from.t) : [];
        snaps = kept; SWEEPSTATS.resumed = (SWEEPSTATS.resumed || 0) + (from ? 1 : 0);
        const c = last = solveSweep(w, Object.assign({}, c0, { zones: zones.slice(), snaps, resume: from || undefined }));
        if (c.timeout) return c;
        if (c.ok) { c.every = 40; c.zones = zones; if (c0.flyCap) c.flyCap = c0.flyCap; return c; }
        // the capped pass is a gamble: when it dies, the cap goes for the rest (zone reruns with it cost more than they
        // won: GDLM 76 16.3 s against 6.8 s uncapped)
        if (c0.flyCap) { c0.flyCap = 0; i--; changeX = null; continue; }
        const dx = c.dieAt ? progressX(c.dieAt) : null;
        if (dx == null) break;
        if (ENV.GDLM_ZDBG) console.log("zone round", i, Math.round(dx / 30), JSON.stringify(zones.map(z => [Math.round(z[0] / 30), Math.round(z[1] / 30), z[2]])));
        // zones over a third of the level: the level is hard all through, the whole-level ladder is cheaper
        if (zones.reduce((a, z) => a + z[1] - z[0], 0) > (w.endX || 1) / 3) { bailX = dx; break; }
        const z = zones.find(z => dx >= z[0] - ZA && dx <= z[1] + ZA);
        if (z) { z[0] -= ZB; z[1] = Math.max(z[1], dx) + ZA; } else zones.push([dx - ZB, dx + ZA]);
        changeX = z ? z[0] : dx - ZB;
      }
      // opts.noFallback: stop here (tools/sweepgrain.js --nofallback: profile the coarse pass alone on a hard level)
      if (opts.noFallback && last) return Object.assign(last, { every: 40, zones });
      // the finer passes are the backtrack: the whole front (no flying cap, no open-air merge)
      const fo = Object.assign({}, opts, { coarse: false, flyCap: 0, flyMerge: 0 });
      // a bail-out keeps what the coarse pass already cleared: the ladder first carries on from the coarse save ~2 zone
      // lengths before the death that stopped it (its front is real states, so a route found is a real run), and only when
      // that finds nothing does it start over from the level's start. flylab E: the coarse pass died at block 243 after 4
      // zones, and the whole-level K8 redo was ~60% of the 50 s solve (2026-11-29, PERF.md "Refine from the save").
      if (bailX != null && !ENV.GDLM_NORESUME) {
        const sv = snaps.filter(q => q.maxX < bailX - 2 * ZB).pop();
        if (sv) for (const k of (opts.ladder || ["8L", 8, 4])) {
          const L = typeof k === "string" && k.endsWith("L"), e = parseInt(k, 10);
          const c = solveSweep(w, Object.assign({}, fo, { every: e, resume: sv, snaps: null }, L ? { loose: true } : {}));
          SWEEPSTATS.tailTries = (SWEEPSTATS.tailTries || 0) + 1;
          if (c.timeout) return c;
          if (c.ok) { c.every = e; c.tailFrom = sv.maxX; if (L) c.loose = true; return c; }
        }
      }
      // "8L" = K8 with the loose buckets first (y 3 units, vy 1): the 3x mini corridor (tools/flylab.js A) 6.8 -> 2.0 s;
      // a route it finds is a real run all the same (merging only drops states)
      for (const k of (opts.ladder || ["8L", 8])) {
        const L = typeof k === "string" && k.endsWith("L"), e = parseInt(k, 10);
        const c = solveSweep(w, Object.assign({}, fo, { every: e }, L ? { loose: true } : {}));
        if (c.timeout) return c;
        if (c.ok) { c.every = e; if (L) c.loose = true; return c; }
      }
      const f = solveSweep(w, fo); f.every = 4; return f;
    }
    let r = sweepOnce(w, opts);
    if (r.ok || r.timeout || opts.allowSkips || opts.anyRoute || opts.noTraps || opts.goal) return r;
    // Rounds (2026-12-02, demon world -- the 2013 Top 1 -- at block 162): the skips-allowed route passes a decoy gravity
    // portal the strict search took and died after (a trap), and LATER portals the strict search never got to, since it
    // died first: their reach is Infinity, so the one-round check read them as "never touched, stuck there" and gave up
    // on a level the skips-allowed sweep beats. Now: the traps found before the strict death are marked (noEffect), the
    // strict search runs again past them, and only a portal it then gets near and never takes ends it, as before.
    const traps = [], ignore = new Set();
    let first = r;
    for (let round = 0; round < 8; round++) {
      // the strict search again with skips allowed would play all its lines a second time to add those it dropped; r._log has
      // what they need of it (sweepOnce0), so only they are played (2026-12-23, PERF.md "Passes that start over"). No log
      // (a strict route turned down at the end, a cut front, a very big search): the whole search again.
      const log = ENV.GDLM_SKIPLOG === "0" ? null : r._log;
      if (log && !log.seeds.length) return first;
      const r2 = sweepOnce(w, Object.assign({}, opts, { allowSkips: true, snaps: null, resume: null, after: log || undefined }));
      if (!r2.ok) return first;
      const path = r2._path, deathX = r.dieAt ? progressX(r.dieAt) : Infinity;
      let fresh = 0, beyond = false;
      for (let k = 0; k < 64; k++) {
        const sk = skipCheck(w, path, r2.events, ignore);
        if (!sk || !sk.killer) break;
        const i = (w.base || w).objects.indexOf(sk.killer);
        if (i < 0 || ignore.has(i)) break;
        // a trap is a portal some route TOOK and then died after (Dash); one no state of the strict search ever touched is
        // out of the route's reach, and passing around it is the no-skip rule's "stuck there" (tests/mechanics.js, 2026-11-29)
        // -- unless it lies past where the strict search died: no verdict yet, the next round's strict search judges it
        const kk = w.routeP ? w.routeP.findIndex(b => b.i === i) : -1;
        const at = progressX(sk.dieAt);
        if (kk >= 0 && r._reach && r._reach[kk] > 0.5) { if (at > deathX + 30 && fresh) { beyond = true; break; } return first; }
        ignore.add(i); traps.push({ i, name: sk.skipped, at: +at.toFixed(1) }); fresh++;
        for (const b of [w.routeP && w.routeP[kk], ...(w.items || []).filter(b => b.i === i)]) if (b) b.trap = true;
      }
      if (!beyond) {
        r2.trapSkips = traps; r2.excused = [...ignore];
        r2.trapWhy = `every route taking ${traps.length === 1 ? "it" : "them"} died (the strict search stopped at x ${first.dieAt ? progressX(first.dieAt).toFixed(0) : "?"}: ${first.why || "?"})`;
        return r2;
      }
      // the traps so far marked: the strict search again, past them
      r = sweepOnce(w, Object.assign({}, opts, { snaps: null, resume: null }));
      if (r.timeout) return first;
      if (r.ok) { r.trapSkips = traps; r.excused = [...new Set([...(r.excused || []), ...ignore])]; r.trapWhy = `every route taking ${traps.length === 1 ? "it" : "them"} died (the strict search first stopped at x ${first.dieAt ? progressX(first.dieAt).toFixed(0) : "?"}: ${first.why || "?"})`; return r; }
      if (r.dieAt && first.dieAt && progressX(r.dieAt) > progressX(first.dieAt)) first = r;   // report the furthest strict death
    }
    return first;
  }
  // what the last sweeps cost (tools/sweepgrain.js prints it): state steps, sweep ticks, the widest front
  const SWEEPSTATS = { steps: 0, ticks: 0, maxFront: 0, byMode: {}, ticksByMode: {}, byCol: [], frontByCol: [] };
  // the next level (tools/sweepgrain.js --json, when the caller gives these arrays): per block of progress the steps that
  // died (deadByCol), merged into a twin (mergeByCol), were cut by the flying / front caps (cutByCol), ran in a later pass
  // than the first (retryByCol: fine zones, the ladder, the skip pass), the ticks there (ticksByCol), the wall time (msByCol) and the
  // wasted work by how it ended (wDeadByCol / wMergeByCol / wCutByCol: when a line dies, loses a merge to a twin or is cut,
  // the steps it ran since it split off)
  const now = typeof performance !== "undefined" && performance.now ? () => performance.now() : () => Date.now();   // byCol: steps per block of progress, frontByCol: the biggest front there (tools/sweepgrain.js --json)
  // the flyers' corridor grid for one band (opts.aim in the sweep): V[c * R + r] = the cost to go from block c, row r
  // (15 units from lo) to the next portal or the end; Infinity = shut or a dead end
  function aimTable(w, lo, hi, h) {
    const key = Math.round(lo) + ":" + Math.round(hi) + ":" + h, memo = w._aim || (w._aim = new Map());
    let A = memo.get(key); if (A) return A;
      const R0 = Math.floor(lo / 15), R = Math.max(1, Math.ceil(hi / 15) - R0), C = Math.ceil(w.endX / 30) + 2;
      const shut = new Uint8Array(C * R), endc = new Uint8Array(C), V = new Float32Array(C * R);
      for (let r = 0; r < R; r++) { const y = (R0 + r) * 15 + 7.5; if (y - h < lo || y + h > hi) for (let c = 0; c < C; c++) shut[c * R + r] = 1; }
      for (const b of w.items) {
        if (b.kind === "mode" || b.kind === "gravity" || b.kind === "dual") { const c = Math.floor((b.x0 + b.x1) / 60); if (c >= 0 && c < C) endc[c] = 1; continue; }
        if (b.kind !== "solid" && b.kind !== "hazard" && b.kind !== "slope") continue;
        const c0 = Math.max(0, Math.ceil((b.x0 - h - 15) / 30)), c1 = Math.min(C - 1, Math.floor((b.x1 + h - 15) / 30 - 1e-9));   // the cell's middle inside the box
        const r0 = Math.max(0, Math.floor((b.y0 - h - 7.5) / 15) - R0 + 1), r1 = Math.min(R - 1, Math.ceil((b.y1 + h - 7.5) / 15) - R0 - 1);
        for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) shut[c * R + r] = 1;
      }
      for (let c = C - 1; c >= 0; c--) for (let r = 0; r < R; r++) {
        const i = c * R + r;
        if (shut[i]) { V[i] = Infinity; continue; }
        // the middle pays (Evgeni 2026-11-29: "slightly easier to fly through the middle"): rows to the nearest shut cell
        // above or below in this block, 4 or more = free, each row closer costs 1.5
        let up = 0, dn = 0; while (up < 4 && r + up + 1 < R && !shut[i + up + 1]) up++; while (dn < 4 && r - dn - 1 >= 0 && !shut[i - dn - 1]) dn++;
        const pen = 1.5 * (4 - Math.min(up, dn, 4));
        if (c === C - 1 || endc[c + 1]) { V[i] = pen; continue; }
        let best = Infinity;
        for (let d = -2; d <= 2; d++) {
          const q = r + d; if (q < 0 || q >= R) continue;
          if (d === 2 && shut[(c + 1) * R + r + 1] || d === -2 && shut[(c + 1) * R + r - 1]) continue;
          const v = V[(c + 1) * R + q] + Math.abs(d); if (v < best) best = v;
        }
        V[i] = best + pen;
      }
      // the line: per block the middle of the rows with the lowest cost (the corridor, or the climb to its mouth)
      const line = new Float32Array(C);
      for (let c = 0; c < C; c++) { let m = Infinity, a = 0, n = 0;
        for (let r = 0; r < R; r++) { const v = V[c * R + r]; if (v < m - 1e-6) { m = v; a = r; n = 1; } else if (Math.abs(v - m) < 1e-6) { a += r; n++; } }
        line[c] = n ? (R0 + a / n) * 15 + 7.5 : NaN; }
      // tight[c]: a corridor narrower than 6 open rows within the next 8 blocks (the cap keeps the whole front there)
      const tight = new Uint8Array(C); let last = -1e9;
      for (let c = C - 1; c >= 0; c--) { let open = 0; for (let r = 0; r < R; r++) if (!shut[c * R + r]) open++;
        if (open > 0 && open < 6) last = c; tight[c] = last - c <= 8 ? 1 : 0; }
      A = { R0, R, C, V, shut, line, tight }; memo.set(key, A);
    return A;
  }
  function sweepOnce(w, opts) {
    const p = GAMEONLY; GAMEONLY = ENV.GDLM_GAMEONLY !== "0";
    // SWEEPSTATS.passes (an array the caller gives, tools/sweepgrain.js --passes): each sweep a solve took, in order: its grain, from
    // which tick, how far it came and what it cost -- a slow solve is mostly passes that start over
    const P = SWEEPSTATS.passes, t0 = P ? now() : 0, n0 = SWEEPSTATS.steps;
    try {
      const r = sweepOnce0(w, opts);
      if (P) P.push({ every: opts.every || 4, cap: opts.flyCap || 0, loose: !!opts.loose, skips: !!opts.allowSkips, zones: (opts.zones || []).length, from: opts.after ? opts.after.t0 : opts.resume ? opts.resume.t : 0,
        ok: r.ok, diedAt: r.dieAt ? Math.round(progressX(r.dieAt) / 30) : null, why: r.ok ? "" : r.why, steps: SWEEPSTATS.steps - n0, ms: Math.round(now() - t0) });
      return r;
    } finally { GAMEONLY = p; }
  }
  function sweepOnce0(w, opts) {
    const K = opts.every || 4, CAP = opts.cap || 6000;
    // opts.zones: [[x0, x1], ...] where the button may change every 4 ticks (a frame) inside an otherwise coarse sweep
    // opts.modeK: {ship: 80, ...} a coarser grain per mode (outside fine zones)
    const MK = opts.modeK || null, FC = opts.flyCap || 0, FCR = opts.flyCapRoom != null ? opts.flyCapRoom : +(ENV.GDLM_FCR || 0);
    const inZone = st => { const x = progressX(st); for (const z of opts.zones) if (x >= z[0] && x <= z[1]) return true; return false; };
    const ZK = (opts.zones && opts.zones.length) || MK ? st => { const x = progressX(st); if (opts.zones) for (const z of opts.zones) if (x >= z[0] && x <= z[1]) return 4; return (MK && MK[st.mode]) || K; } : null;
    const maxTicks = maxTicksOf(w);
    // states merged by y to 1 unit and vy to 0.5 a tick (opts.fine: y to 1/4, vy to 0.05), and by the objects used
    // that are not yet behind: an object stays in the key until the player is 40 units past its RIGHT EDGE. It was 40
    // past its centre, but a portal's skip is counted only 15 past its right edge: for a wide portal (Electroman's flat
    // gravity portal at block 804, 75 wide) a route that took it and one that did not merged in between, the merge
    // could keep the one that did not, and the no-skip rule then dropped it: every way through was lost
    // (2026-11-24; tools/stuck.js --sweeps found it)
    // opts.loose: y to 3 units, vy to 1 (bigger buckets: fewer states; PERF.md "Sweep grain")
    const FY = opts.fine ? 4 : opts.loose ? 1 / 3 : 1, FV = opts.fine ? 20 : opts.loose ? 1 : 2;
    const usedX1 = fw => { if (!fw.usedX1) { fw.usedX1 = fw.objects.map(o => o.x); for (const b of fw.items) if (b.i != null && b.x1 > fw.usedX1[b.i]) fw.usedX1[b.i] = b.x1; } return fw.usedX1; };
    usedX1(w);
    // a level that turns its gameplay: the frame and the trigger queue's channel are part of the state (frameWorld)
    const rotL = !!(w.trig && w.trig.queue && w.trig.queue.rots.length);
    // opts.flyMerge Q: a flyer with more than 2Q units of room to the nearest wall merges by y to Q units and vy to 1 (the
    // open air is "free": nearby heights there lead to the same choices; near a wall the buckets stay fine)
    const FM = opts.flyMerge || (ENV.GDLM_FLYMERGE !== undefined && ENV.GDLM_FLYMERGE !== "" ? +ENV.GDLM_FLYMERGE : 15);   // GDLM_FLYMERGE Q: every pass merges open-air flyers; default 15 since 2026-12-13 (PERF.md), GDLM_FLYMERGE=0 = off (the fine passes' flyMerge: 0 falls through to it, as tested)
    // slT: how long it has ridden the slope decides its launch (launchOff), so two lines that differ only there are two lines. Merged, Hexagon
    // Force's dual balls lost the one that gets through at block 664 (2026-12-25). GDLM_SLOPEKEY=0 = merged as before (lib/dual.js too)
    const fkey = (s, held) => [FM && s._clr > 2 * FM ? "o" + Math.round(s.y / FM) : Math.round(s.y * FY), FM && s._clr > 2 * FM ? Math.round(s.vy) : Math.round(s.vy * FV), s.grav, s.mode, s.sp, s.dashing ? 1 : 0,
      s.grounded ? 1 : 0, held ? 1 : 0, held && s.hDead ? 1 : 0, s.ring ? 1 : 0, s.swingPend ? 1 : 0, s.lb > 0 ? s.lb : 0, SLOPEKEY && s.slT ? Math.min(s.slT, 24) : 0,
      s.used.filter(i => usedX1(rotL ? fwOf(w, s) : w)[i] > s.x - 40).join("."), D.dualKey(s.p2, SLOPEKEY), COINKEY(w, s)].join(":") + (rotL ? ":" + (s.hd || 0) + ":" + (s.ch || 0) + ":" + Math.round(s.x) : "");
    // opts.start: solve the rest of the level from this state (opts.held: the button is down there)
    const s0 = opts.start ? clone(opts.start) : startState(w), T0 = s0.tick || 0, held0 = !!opts.held;
    // the sweep fires only gameplay triggers (GAMEONLY): a start state carried in from a full run keeps the deco triggers'
    // fired keys it can never use, and every state that fires anything copied them all (GLUNGUS after its rooms, 2026-12-18:
    // 185 kB of fired keys a state, the sweep out of 4 GB in 11 min). Keep the live ones only.
    if (GAMEONLY && s0.fired && w.trig) { const f = {}; let n = 0, m = 0;
      for (const k in s0.fired) { n++; const t = trigOf(w, k); if (t && t.live) { f[k] = s0.fired[k]; m++; } }
      if (m < n) s0.fired = f; }
    // The intended route, not just the fewest presses (the user on a Deadlocked map: "the player skips
    // the portal ... in normal levels you usually dont skip portals"). Ranked in order: portals (mode,
    // gravity, speed, size, teleport) passed without taking them, then orbs and pads passed unused,
    // then presses. opts.anyRoute: presses only, as before.
    const route = !opts.anyRoute;
    if (route && !w.routeP) {
      const by = kinds => w.items.filter(b => kinds.includes(b.kind)).sort((a, b) => a.x1 - b.x1);
      w.routeP = by(["mode", "gravity", "speed", "size", "teleport", "dual"]); w.routeO = by(["orb", "pad"]);
      // portals of the same effect stacked at one x (a column of two gravity portals so any height takes
      // one) are one requirement: skipping counts only when the player passes the last of them having
      // taken none. g[k] = index of the group's last member in routeP.
      const eff = b => b.kind + ":" + (b.d.mode || "") + ":" + (b.d.grav != null ? b.d.grav : "") + ":" + (b.d.speed != null ? b.d.speed : b.d.name);
      const P = w.routeP, cx = b => (b.x0 + b.x1) / 2;
      w.routeGroup = forkGroups(w, P, stackGroups(P, eff, (b, c) => Math.abs(cx(c) - cx(b)) < 30));
    }
    // then, in flying modes, ticks spent within NEAR units of a wall (solid, hazard, slope or the
    // band's floor/roof): the user on the same map, "he waves way too close to the border"
    const NEAR = 12, NEAR_MAX = 45;
    const DUALHUG = !(typeof process !== "undefined" && process.env && process.env.GDLM_DUALHUG === "0");
    const DUALALIGN = !(typeof process !== "undefined" && process.env && process.env.GDLM_DUALALIGN === "0");
    // GDLM_DUALMIRROR=N (an experiment, off by default; Evgeni 2026-12-13 on Hexagon Force's dual ship: "almost everywhere after
    // the dual there is some landing/release for alignment, otherwise duals are impossible"): in a flying dual a front over N is
    // cut to the N most mirror-aligned states (alignErr in 5-unit steps, then the usual rank), so the first moves kept after
    // a dual portal are the landings / releases that put both flyers on the band's floor and roof, and the search then stays
    // near the mirror. tools/dualalign.js measures a route's mirror error.
    // mirror-first front in flying duals: the default since 2026-12-13 (PERF.md "Flying duals: the mirror-first front"); GDLM_DUALMIRROR=0 = off
const DUALMIRROR = (() => { const v = typeof process !== "undefined" && process.env && process.env.GDLM_DUALMIRROR; return v !== undefined && v !== "" ? +v : 500; })();
    // how far two dual flyers are from full symmetry: mirrored (opposite gravity) = y1 - floor vs roof - y2 and
    // vy1 = -vy2; same gravity = y1 = y2 and vy1 = vy2 (the velocity term in units per 8 ticks)
    const alignErr = st => {
      const q = st.p2; if (!q) return 0;
      if (q.grav !== st.grav && isFinite(st.floorY) && isFinite(st.ceilY))
        return Math.abs((st.y - st.floorY) - (st.ceilY - q.y)) + 8 * Math.abs(st.vy + q.vy);
      return Math.abs(st.y - q.y) + 8 * Math.abs(st.vy - q.vy);
    };
    // opts.aim (with flyCap; off by default, PERF.md "Aiming ahead, tried": the aiming layout 3x faster, GDLM 78 1.8x
    // slower; aim: "line" ranks by distance to the grid's best line instead of the cost): the corridor read ahead as a grid -- the "cube game" of flying (Evgeni 2026-11-29: "reduce the
    // flying into a cube game", "if i need to fly to a corridor up i see it early like 3 seconds ahead"). Per flying band a
    // cost-to-go over blocks x 15-unit rows: a cell the player's box would touch is shut, a move is up to 2 rows a block
    // (the wave's 45 degrees), each row moved costs 1 and a row beside a wall 3. A flyer in a gap that ends shut (a dead
    // end ahead) is ranked last however much room it has now. Mode / gravity / size portals end the look-ahead.
    const tightAt = st => { const lo = isFinite(st.floorY) ? st.floorY : 0, hi = isFinite(st.ceilY) ? Math.min(st.ceilY, w.skyY - 210) : w.skyY - 210;
      const A = aimTable(w, lo, hi, halfOf(st) - 2), c = Math.floor(progressX(st) / 30); return c >= 0 && c < A.C && A.tight[c]; };
    const aimV = st => {
      if (!opts.aim) return 0;
      const lo = isFinite(st.floorY) ? st.floorY : 0, hi = isFinite(st.ceilY) ? Math.min(st.ceilY, w.skyY - 210) : w.skyY - 210;
      const A = aimTable(w, lo, hi, halfOf(st) - 2);
      // where it is now and where its line takes it in 24 ticks (a wave flying at a roof has room now and none soon)
      const at = (x, y) => { const c = Math.floor(x / 30), r = Math.floor(y / 15) - A.R0; if (c < 0 || c >= A.C) return 0;
        let v = Infinity; for (let d = -1; d <= 1; d++) { const q = r + d; if (q >= 0 && q < A.R) v = Math.min(v, A.V[c * A.R + q] + 4 * Math.abs(d)); }
        return v === Infinity ? 1e9 : v; };
      const x = progressX(st), T = +(ENV.GDLM_AIMT || 12), sp = SPEEDS[st.sp] || SPEEDS[1];
      if (opts.aim === "line") { const c = Math.floor((x + sp.x * T / 4) / 30), y = st.y + st.vy * T / 4;
        return c >= 0 && c < A.C && A.line[c] === A.line[c] ? Math.abs(y - A.line[c]) : 0; }
      return Math.max(at(x, st.y), at(x + sp.x * T / 4, st.y + st.vy * T / 4));
    };
    const hug = st => {
      st._clr = 0; if (!FLY[st.mode] && st.mode !== "wave") return 0;   // returns 100000 (very near) or 1 (near): hg = 100000 x very + near
      let lo = isFinite(st.floorY) ? st.floorY : 0, hi = isFinite(st.ceilY) ? st.ceilY : Infinity;
      const fw = fwOf(w, st);
      for (const b of nearDyn(fw, st, near(fw, st.x, st.y))) {
        if (b.kind !== "solid" && b.kind !== "hazard" && b.kind !== "slope") continue;
        if (b.x1 < st.x - 6 || b.x0 > st.x + 6) continue;
        if (b.y1 <= st.y && b.y1 > lo) lo = b.y1; else if (b.y0 >= st.y && b.y0 < hi) hi = b.y0;
      }
      // near = closer than half the room to the middle (capped at 1.5 blocks): Jumper's ship kept
      // 12-15 units off spike rows with 150-210 of room under a flat 12-unit rule (visuals, 2026-11-23)
      const h = halfOf(st), c = Math.min(st.y - lo, hi - st.y) - h, room = (hi - lo) / 2 - h; st._clr = c;
      // two tiers, ranked in this order: within NEAR (12) of a wall, then within the room-scaled
      // distance (one count alone traded a few very close passes for fewer moderate ones)
      // the wave only moves at 45 degrees: holding the middle half of a flat corridor made a run of
      // 3-frame zigzags (Deadlocked map, 14.6 s); it keeps the middle 70% instead, longer legs
      const share = st.mode === "wave" ? 0.3 : 0.5;
      return c < NEAR ? 100000 : c < Math.min(NEAR_MAX, Math.max(NEAR, room * share)) ? 1 : 0;
    };
    // THE USER'S RULE (2026-11-23, firm): "we need to stop accepting those secret ways by the solvers.
    // especially in official levels. if the solver skips something, its 99% wrong." A route that passes a
    // portal (mode, gravity, speed, size, teleport) without taking it is dropped, not ranked: the solve
    // reports where it got stuck ("skipped <portal> at x"). opts.allowSkips: the old ranking (debugging).
    const strict = route && !opts.allowSkips;
    // fewest skipped portals first; orbs/pads skipped (so) are only counted, never ranked: an orb may be a decoy
    // and taking it is not the level's requirement (the user, 2026-11-24)
    const better = (a, b) => a.sp !== b.sp ? a.sp < b.sp : a.hg !== b.hg ? a.hg < b.hg : a.cost < b.cost;
    // "would this portal change nothing" is judged on the state crossing the portal's CENTRE, as skipCheck judges it;
    // judged 15 past its right edge instead, a ball flipping gravity in Electroman's lower lane (block 804) had normal
    // gravity there, its untaken normal-gravity portal counted as no change, it won the sweep and the final skipCheck
    // (gravity flipped at the centre) then rejected the whole solve (2026-11-24)
    if (route && !w.routeC) { const cx = b => (b.x0 + b.x1) / 2; w.routeC = w.routeP.map((b, k) => k).sort((a, b) => cx(w.routeP[a]) - cx(w.routeP[b])); }
    const skips = (n, st) => {  // advance the node's own pointers past what the player has now passed
      let { pi, oi, sp, so, ci, ne, skippedAt } = n;
      while (ci < w.routeC.length && (w.routeP[w.routeC[ci]].x0 + w.routeP[w.routeC[ci]].x1) / 2 <= st.x) {
        const k = w.routeC[ci]; if (noEffect(w.routeP[k], st, w)) { ne = ne ? new Set(ne) : new Set(); ne.add(k); } ci++;
      }
      while (pi < w.routeP.length && w.routeP[pi].x1 < st.x - 15) {
        const grp = w.routeGroup[pi];
        if (pi === Math.max(...grp) && reach[pi] <= REACH && !(ne && ne.has(pi)) && !grp.some(k => usedIn(st, w.routeP[k].i))) { sp++; skippedAt = w.routeP[pi]; }
        pi++;
      }
      while (oi < w.routeO.length && w.routeO[oi].x1 < st.x - 15) { if (!usedIn(st, w.routeO[oi].i)) so++; oi++; }
      n.pi = pi; n.oi = oi; n.sp = sp; n.so = so; n.skippedAt = skippedAt; n.ci = ci; n.ne = ne;
    };
    // reach[k]: the nearest any search state came to portal k (see the loop below); here because skips()
    // reads it from the very first node (solveFrom starts past portals: it threw before, 2026-11-23)
    const REACH = 60, reach = route ? w.routeP.map(() => Infinity) : [];
    // A node of the front is one line of play: its state s and the button's changes so far (ev: a chain of { t, h, up }, newest
    // first). Where a line does not split, its state is stepped in place and its node kept: only a line that splits is copied
    // (every tick used to copy every state and keep it for good; the copies and their clearing away were a quarter of a long search)
    const copyNode = n => ({ s: clone(n.s), cost: n.cost, held: n.held, ev: n.ev, pi: n.pi, oi: n.oi, sp: n.sp, so: n.so, hg: n.hg, ci: n.ci, ne: n.ne, skippedAt: n.skippedAt, ln: n.ln, _ae: 0, _aim: 0 });
    const copyFront = f => f.map(copyNode);
    let front = [copyNode({ s: s0, cost: 0, held: held0, ev: null, pi: 0, oi: 0, sp: 0, so: 0, hg: 0, ci: 0, ne: null, skippedAt: null, ln: 0 })];
    if (route && !rotL) { skips(front[0], s0); front[0].sp = front[0].so = 0; }
    const eventsOf = node => {
      const ev = [];
      for (let e = node.ev; e; e = e.up) ev.push({ tick: e.t, type: e.h ? "press" : "release" });
      return ev.reverse();
    };
    // opts.onCheckpoint(events, state, held): every opts.checkpointSecs (default 30) seconds, the best
    // route so far (events from T0, the state it has reached), so a long solve that is stopped can
    // carry on from there (tools/difficulty_solve.js writes it to local/difficulty/NN.part.json)
    const CK = (opts.checkpointSecs || 30) * 1000; let ckAt = Date.now() + CK;
    let far = null, won = null, peak = 0;
    const SS = SWEEPSTATS.deadByCol ? SWEEPSTATS : null, colOf = st => Math.max(0, Math.floor((rotL ? progressX(st) : st.x) / 30));
    if (SS) SS.pass = (SS.pass || 0) + 1;
    // A portal no state of the search ever came within REACH units of (a decorative one far above the play,
    // ClockWood's ball portal at y 675, Spooky Dash's teleport at y 1605) is not a requirement; one the search
    // got near and still never took is (the no-skip rule: stuck there). reach[k]: the nearest any state came
    // to portal k's group while approaching it.
    const boxGap = (st, b) => Math.max(0, b.x0 - (st.x + 15), (st.x - 15) - b.x1, b.y0 - (st.y + 15), (st.y - 15) - b.y1);
    // opts.snaps (an array): the front saved every SNAP ticks, so a rerun that changes only what lies ahead (a new or
    // stricter zone in the coarse pass) carries on from the last save before the change (opts.resume) instead of from
    // the start (Evgeni 2026-11-29: "the whole point of checkpoints and sections is just to redo things quicker").
    // Nodes change as the search goes on, so a save is a copy of the front, and so is what a rerun starts from.
    const SNAP = opts.snapEvery || 480; let tStart = T0;
    if (opts.resume) { const R = opts.resume; front = copyFront(R.front); for (let k = 0; k < reach.length; k++) reach[k] = R.reach[k]; far = R.far; peak = R.peak; tStart = R.t; }
    // log: what a strict search leaves for the skips-allowed one after it (opts.after). That one is this one plus the lines
    // dropped here for a skipped portal (a line with no skip always beats a twin with one), so it needs only those lines (seeds: { t, n },
    // the node after tick t) and, per tick from the first of them on, what they would have met: the keys of the front (a
    // twin loses), what changed in reach, how many flyers and lines there were (the caps). null: not kept, too big or the front was cut.
    const LOGKEYS = 1e6, noLog = !strict || opts.goal || opts.keep;
    let log = noLog ? null : opts.resume ? (opts.resume.log ? { ...opts.resume.log, seeds: opts.resume.log.seeds.slice(), ticks: opts.resume.log.ticks.slice() } : null) : { seeds: [], ticks: [], t0: -1, reach: null, keys: 0 };
    const after = opts.after || null; let si = 0;
    if (after) { front = []; for (let k = 0; k < reach.length; k++) reach[k] = after.reach[k]; tStart = after.t0; }
    let timedOut = false;
    const evAt = (node, held, was, t) => held === was ? node.ev : { t, h: held, up: node.ev };   // the line's button changes, with this tick's
    for (let t = tStart; t < maxTicks && (front.length || (after && si < after.seeds.length)) && !won; t++) {
      // opts.deadline (ms since epoch): a search past it stops and says so (seedsolve's time limit per repair, Evgeni 2026-11-29)
      if (opts.deadline && (t & 31) === 0 && Date.now() > opts.deadline) { timedOut = true; break; }
      if (opts.snaps && (t - T0) % SNAP === 0 && t !== tStart) { let mx = -Infinity; for (const n of front) { const x = progressX(n.s); if (x > mx) mx = x; }
        opts.snaps.push({ t, front: copyFront(front), reach: reach.slice(), far, peak, maxX: mx, log: log && { ...log, seeds: log.seeds.slice(), ticks: log.ticks.slice() } }); }
      const near = [];
      if (route && !rotL && front.length) for (let k = 0; k < w.routeP.length; k++) {
        const b = w.routeP[k], fx = front[0].s.x;
        if (fx < b.x0 - 90 || fx > b.x1 + 20) continue;
        let m = reach[k];
        for (const n of front) { const d = n.s.p2 ? Math.min(boxGap(n.s, b), boxGap({ x: n.s.x, y: n.s.p2.y }, b)) : boxGap(n.s, b); if (d < m) m = d; if (m === 0) break; }
        for (const g of w.routeGroup[k]) if (m < reach[g]) { reach[g] = m; near.push(g, m); }
      }
      const met = after ? after.ticks[t - after.t0] : null;
      if (met) for (let q = 0; q < met.near.length; q += 2) if (met.near[q + 1] < reach[met.near[q]]) reach[met.near[q]] = met.near[q + 1];
      if (opts.onCheckpoint && Date.now() >= ckAt && front.length) {
        ckAt = Date.now() + CK;
        const b = front.reduce((m, n) => (better(n, m) ? n : m));
        opts.onCheckpoint(eventsOf(b), clone(b.s), b.held);
      }
      const tk0 = SS ? now() : 0, tc = SS && front[0] ? colOf(front[0].s) : 0;
      const next = new Map(); SWEEPSTATS.ticks++; if (front[0]) SWEEPSTATS.ticksByMode[front[0].s.mode] = (SWEEPSTATS.ticksByMode[front[0].s.mode] || 0) + 1; if (front.length > SWEEPSTATS.maxFront) SWEEPSTATS.maxFront = front.length;
      for (const n of front) {
        const split = t % (ZK ? ZK(n.s) : K) === 0, was = n.held, was0 = n.s, mode0 = was0.mode, x0 = was0.x;
        for (let c = split ? 0 : 1; c < 2; c++) {   // a line that splits: the button up on a copy, then down on the line itself
          const held = split ? c === 1 : was, press = held && !was;
          // turned gameplay looks at the state before the step too (skipsTurned), so there every step is a copy
          const node = c === 0 ? copyNode(n) : n, st = c === 1 && rotL ? (node.s = clone(was0)) : node.s;
          step(w, st, { press, held }); SWEEPSTATS.steps++; SWEEPSTATS.byMode[mode0] = (SWEEPSTATS.byMode[mode0] || 0) + 1; { const B = SWEEPSTATS.byCol; if (B) { const q = Math.max(0, Math.floor((rotL ? progressX(was0) : x0) / 30)); B[q] = (B[q] || 0) + 1; } }
          if (SS && SS.pass > 1) SS.retryByCol[tc] = (SS.retryByCol[tc] || 0) + 1;
          if (st.dead) { if (SS) { SS.deadByCol[tc] = (SS.deadByCol[tc] || 0) + 1; SS.wDeadByCol[tc] = (SS.wDeadByCol[tc] || 0) + (held === was ? node.ln : 0) + 1; } if (!far || progressX(st) > progressX(far.s)) far = { s: st, ev: evAt(node, held, was, t) }; continue; }
          // opts.keep(state): a corridor (lib/solvetools.js solveIn): a state outside it is dropped (counted as the furthest
          // "left the corridor" when nothing else gets further)
          if (opts.keep && !opts.keep(st)) { if (!far || progressX(st) > progressX(far.s)) far = { s: Object.assign(st, { why: "left the corridor" }), ev: evAt(node, held, was, t) }; continue; }
          node.ln = held === was ? node.ln + 1 : 1;   // steps since this line split off (wasted work when it ends)
          node.ev = evAt(node, held, was, t); node.held = held; if (press) node.cost++;
          // in dual both players count: player 2 sliding a wall was free before, so Hexagon Force's sweep kept a route
          // whose player 2 slid the diamond at block 443 into the same lane as player 1 (dead at 458) over the one that
          // passes (PHYSICS.md "Dual"; GDLM_DUALHUG=0 = the old player-1-only rank)
          if (route) { if (rotL) Object.assign(node, skipsTurned(w, { s: was0, sp: node.sp, so: node.so, skippedAt: node.skippedAt }, st)); else skips(node, st); node.hg += hug(st) + (st.p2 && DUALHUG ? hug({ ...st.p2, x: st.x }) : 0); }
          // opts.strict: a route that skips a portal is out (to find where the intended route dies)
          if ((strict || opts.strict) && node.sp > 0) {
            const sk = node.skippedAt;
            if (log) { if (log.t0 < 0) { log.t0 = t; log.reach = reach.slice(); } log.seeds.push({ t, n: node }); }
            if (!far || progressX(st) > progressX(far.s)) far = { s: Object.assign(clone(st), { why: "skipped a portal", killer: sk ? sk.o : null, skipped: sk ? sk.d.name + " at x " + Math.round((sk.x0 + sk.x1) / 2) + (rotL ? " y " + Math.round((sk.y0 + sk.y1) / 2) : "") : "a portal" }), ev: node.ev };
            continue;
          }
          if (st.done) { if (!won || better(node, won)) won = node; continue; }
          // opts.goal(state, held): this state rejoins a known route (lib/incsolve.js: the old route's exact
          // state at this tick), so the search ends here as won; the result's goalTick says where
          if (opts.goal && opts.goal(st, held)) { node.goal = st.tick; if (!won || better(node, won)) won = node; continue; }
          const k = fkey(st, held), old = next.get(k);
          if (SS && old) SS.mergeByCol[tc] = (SS.mergeByCol[tc] || 0) + 1;
          if (!old || better(node, old)) next.set(k, node);
          if (SS && old) SS.wMergeByCol[tc] = (SS.wMergeByCol[tc] || 0) + (next.get(k) === node ? old.ln : node.ln);
        }
      }
      if (after) {
        for (; si < after.seeds.length && after.seeds[si].t === t; si++) { const n = copyNode(after.seeds[si].n), k = fkey(n.s, n.held), old = next.get(k); if (!old || better(n, old)) next.set(k, n); }
        if (met) for (const k of met.keys) next.delete(k);
      }
      front = [...next.values()]; const nf = front.length;
      const rec = log && log.t0 >= 0 ? { keys: [...next.keys()], near, fly: 0, n: nf } : null;
      if (rec) { log.ticks.push(rec); if ((log.keys += nf) > LOGKEYS) log = null; }
      if (ENV.GDLM_SWEEPMEM && t % +ENV.GDLM_SWEEPMEM === 0 && front[0]) console.log("sweepmem", t, front.length, typeof process !== "undefined" ? Math.round(process.memoryUsage().heapUsed / 1e6) + "MB" : "",
        Object.entries(front[0].s).map(([k, v]) => [k, v && typeof v === "object" ? (() => { try { return require("v8").serialize(v).length; } catch (e) { return -1; } })() : 0]).filter(e => e[1] > 300).sort((a, b) => b[1] - a[1]).slice(0, 8).join(" "));
      if (DUALMIRROR && front.length > DUALMIRROR && front[0].s.p2 && FLY[front[0].s.mode] && FLY[front[0].s.p2.mode]) {
        for (const n of front) n._ae = Math.round(alignErr(n.s) / 5);
        front.sort((a, b) => a._ae - b._ae || (better(a, b) ? -1 : better(b, a) ? 1 : 0));
        if (SS) for (let i = DUALMIRROR; i < front.length; i++) SS.wCutByCol[tc] = (SS.wCutByCol[tc] || 0) + front[i].ln;
        front.length = DUALMIRROR; log = null;
      }
      // opts.flyCap: in ship / wave / swing / UFO (Evgeni 2026-11-29: "it's so free ... reduce the flying into a cube game")
      // keep only the flyCap best flying states (fewest skips, furthest from the walls, fewest presses: the calmest
      // corridor) outside the fine zones; a run that dies gets a zone there, where the front is whole again
      const FCN = met ? Math.max(0, FC - met.fly) : FC;   // flyers this pass may keep: the cap less those of the search before
      if (FC && (rec || front.length > FCN)) {
        const fl = [], rest = [];
        // not in duals: their two flyers need the aligned states the cap would cut (DUALALIGN)
        for (const n of front) ((FLY[n.s.mode] || n.s.mode === "wave") && !n.s.p2 && !(opts.zones && inZone(n.s)) && !(FCR && (n.s._clr || 0) < FCR) && !(opts.aim && tightAt(n.s)) ? fl : rest).push(n);
        if (rec) rec.fly = Math.min(FC, fl.length);
        if (fl.length > FCN) {
          // ranked by skips, then room to the nearest wall now (the middle of the corridor), then presses
          if (opts.aim) for (const n of fl) n._aim = aimV(n.s);
          fl.sort((a, b) => a.sp - b.sp || (opts.aim === "dead" ? (a._aim >= 1e9) - (b._aim >= 1e9) : opts.aim ? a._aim - b._aim : 0) || (b.s._clr || 0) - (a.s._clr || 0) || a.cost - b.cost);
          if (SS) for (let i = FCN; i < fl.length; i++) SS.wCutByCol[tc] = (SS.wCutByCol[tc] || 0) + fl[i].ln;
          fl.length = FCN; front = rest.concat(fl); }
      }
      if (front.length > CAP) { log = null;
        front.sort((a, b) => better(a, b) ? -1 : better(b, a) ? 1 : 0);
        // Evgeni (2026-11-29): "the point of some duals (anything that flies) is that usually we need to reset both sides on
        // ground/roof, to create the full symmetry; otherwise if they are not aligned sometimes its just impossible". A
        // reset (both pushed to the band's floor / roof) ranks no better than drifting on, so the cut dropped it. In a
        // flying dual a share of the front is kept for the best-aligned states (mirror or same-side error, alignErr).
        if (DUALALIGN && front[0].s.p2 && FLY[front[0].s.mode] && FLY[front[0].s.p2.mode]) {
          const keep = Math.floor(CAP * 0.8), rest = front.slice(keep);
          rest.sort((a, b) => alignErr(a.s) - alignErr(b.s));
          if (SS) for (let i = CAP - keep; i < rest.length; i++) SS.wCutByCol[tc] = (SS.wCutByCol[tc] || 0) + rest[i].ln;
          front = front.slice(0, keep).concat(rest.slice(0, CAP - keep));
        } else if (CAP_SPREAD && FLY[front[0].s.mode]) {
          // a flying front keeps its heights (2026-12-03, Heaven And Hell: the way out of the level is a one-block hole at the
          // top of the end wall, reached by climbing 300 units early; the ranked cut kept only the low, calm states and every
          // one of them hit the wall, while a coarse search over all heights (tools/envelope.js) flew through). 70% of the cap
          // by rank, the rest the best state of each 10-unit height not yet kept. GDLM_CAPSPREAD=0 = the ranked cut alone.
          // the rest goes round the 10-unit heights in turn (best ranked first in each), so a narrow lane far from the
          // ranked states keeps a few dozen of its own (one per height was not enough: they need the right speed too)
          const keep = Math.floor(CAP * 0.7), kept = front.slice(0, keep), byH = new Map();
          for (let i = keep; i < front.length; i++) { const k = Math.round(front[i].s.y / 10); if (!byH.has(k)) byH.set(k, []); byH.get(k).push(front[i]); }
          const lanes = [...byH.values()];
          for (let r = 0; kept.length < CAP; r++) { let any = false; for (const l of lanes) if (r < l.length && kept.length < CAP) { kept.push(l[r]); any = true; } if (!any) break; }
          if (SS) SS.wCutByCol[tc] = (SS.wCutByCol[tc] || 0) + front.length - kept.length;
          front = kept;
        } else { if (SS) for (let i = CAP; i < front.length; i++) SS.wCutByCol[tc] = (SS.wCutByCol[tc] || 0) + front[i].ln; front.length = CAP; }
      }
      if (SS) { if (front.length < nf) SS.cutByCol[tc] = (SS.cutByCol[tc] || 0) + nf - front.length; SS.ticksByCol[tc] = (SS.ticksByCol[tc] || 0) + 1; SS.msByCol[tc] = (SS.msByCol[tc] || 0) + now() - tk0; }
      if (front.length && SWEEPSTATS.frontByCol) { const c = Math.max(0, Math.floor((rotL ? progressX(front[0].s) : front[0].s.x) / 30)), F = SWEEPSTATS.frontByCol; if (!(F[c] >= front.length)) F[c] = front.length; }
      if (opts.trace) opts.trace(t, front);   // debugging (tools/stuck.js --trace): the front after each tick
      if (rec) rec.n = front.length;
      peak = Math.max(peak, front.length + (met ? met.n : 0));
    }
    if (!won) {
      const tr = far ? eventsOf(far) : [];
      const fail = { ok: false, clicks: [], trail: tr, dieAt: far && far.s, why: far && far.s.why, killer: far && far.s.killer, skipped: far && far.s.skipped, peak, sweep: true, timeout: timedOut || undefined };
      Object.defineProperty(fail, "_reach", { value: reach });   // for the trap check (solveSweep): did any state touch it
      if (log) Object.defineProperty(fail, "_log", { value: log });
      return fail;
    }
    const events = eventsOf(won);
    // label each press with what it did, from a replay
    let path;
    if (!opts.start) path = run(w, events).path;
    else { // replay from the start state; path[t] by absolute tick
      path = []; const st = clone(s0), evm = new Map(events.map(e => [e.tick, e.type])); let h = held0;
      path[st.tick] = clone(st);
      while (!st.dead && !st.done && st.tick < maxTicks && !(won.goal != null && st.tick >= won.goal)) { const e = evm.get(st.tick); const press = e === "press";
        if (e) h = press; step(w, st, { press, held: h }); path[st.tick] = clone(st); }
    }
    const clicks = events.map(e => ({ type: e.type, tick: e.tick, lo: e.tick, hi: e.tick, ms: 0, x: path[e.tick].x,
      act: e.type === "press" ? (path[Math.min(e.tick + 1, path.length - 1)].act || "hold") : "release" }));
    // portals every route could reach and this one passed untaken: stuck there (the user's no-skip rule; under strict)
    let excused = [];
    if (strict) { const far = new Set(w.routeP.filter((b, k) => reach[k] > REACH).map(b => b.i)); excused = [...far];
      const sk = skipCheck(w, path, events, far); if (sk) return Object.assign(sk, { peak, sweep: true }); }
    const outOfReach = route && !rotL ? w.routeP.filter((b, k) => reach[k] > REACH && b.x1 < (path[path.length - 1] || {}).x).map(b => b.d.name + " at x " + Math.round((b.x0 + b.x1) / 2) + " y " + Math.round((b.y0 + b.y1) / 2)) : [];
    const res = { ok: true, clicks, events, peak, sweep: true, goalTick: won.goal, skipped: route ? { portals: won.sp, orbs: won.so } : undefined, outOfReach,
      excused };   // object indices of the portals the no-skip check let pass: a saved route is replayed with the same list (difficulty_solve.js clearsLean)
    Object.defineProperty(res, "_path", { value: path, enumerable: false });   // for the trap check (solveSweep)
    return res;
  }

  // a portal that would change nothing for this player (a ship portal while a ship, a speed portal at that
  // speed, a gravity portal pointing the way gravity already points, the size it already is) is not a
  // requirement: passing it untouched is no secret way (Stereo Madness's second ship portal inside a ship)
  const usedIn = (st, i) => st.used.includes(i) || !!(st.p2 && st.p2.used.includes(i));
  // ---- the no-skip rule in a level that turns its gameplay (2900) ----
  // x is not "how far" there (frameWorld), so a portal counts as passed on the tick the player crosses it IN ITS FRAME
  // -- its right edge 15 behind the player -- while within TURN_NEAR units of it across the travel (the stand-in for the
  // sweep's reach test: a portal far above or below the route at that x belongs to another stretch of the level).
  const TURN_NEAR = 150, PORTALK = { mode: 1, gravity: 1, speed: 1, size: 1, teleport: 1, dual: 1 };
  function routeIndex(w) {
    if (!w.routeP) {
      const by = kinds => w.items.filter(b => kinds.includes(b.kind)).sort((a, b) => a.x1 - b.x1);
      w.routeP = by(["mode", "gravity", "speed", "size", "teleport", "dual"]); w.routeO = by(["orb", "pad"]);
      const eff = b => b.kind + ":" + (b.d.mode || "") + ":" + (b.d.grav != null ? b.d.grav : "") + ":" + (b.d.speed != null ? b.d.speed : b.d.name);
      const P = w.routeP, cx = b => (b.x0 + b.x1) / 2, cy = b => (b.y0 + b.y1) / 2;
      w.routeGroup = forkGroups(w, P, stackGroups(P, eff, (b, c) => Math.abs(cx(c) - cx(b)) < 30 && Math.abs(cy(c) - cy(b)) < 300));
    }
    if (!w.routeK) { w.routeK = new Map(); w.routeP.forEach((b, k) => w.routeK.set(b.i, k)); }
    return w;
  }
  // the portals (and orbs / pads) the player crossed from state a to state b (same frame), as base-world items
  function crossedTurned(w, a, b) {
    if (!a) return [];
    // a turn (2900) between a and b: the portals stacked at the turn spot in the old frame -- overlapping the player's
    // column there and within TURN_NEAR across -- count as passed at the turn (Dash x 6735: cube, mini, gravity, 0.5x
    // and the 2900 in one corridor; a route 130 below the corridor turned up there with none of them, 2026-11-25)
    if ((a.hd || 0) !== (b.hd || 0)) {
      const fa = fwOf(w, a), out = [];
      for (const o of near(fa, a.x)) {
        if (!PORTALK[o.kind]) continue;
        if (o.x0 > a.x + 30 || o.x1 < a.x - 15) continue;
        if (Math.abs((o.y0 + o.y1) / 2 - a.y) > TURN_NEAR) continue;
        out.push(o);
      }
      return out;
    }
    const fw = fwOf(w, b), out = [];
    for (const o of near(fw, b.x)) {
      if (!(PORTALK[o.kind] || o.kind === "orb" || o.kind === "pad")) continue;
      if (!(o.x1 < b.x - 15 && o.x1 >= a.x - 15)) continue;
      if (Math.abs((o.y0 + o.y1) / 2 - b.y) > TURN_NEAR) continue;
      out.push(o);
    }
    return out;
  }
  function skipsTurned(w, n, st) {
    routeIndex(w);
    let { sp, so } = n, skippedAt = n.skippedAt || null;
    for (const o of crossedTurned(w, n.s, st)) {
      if (!PORTALK[o.kind]) { if (!usedIn(st, o.i)) so++; continue; }
      const k = w.routeK.get(o.i);
      if (k === undefined || noEffect(o, st)) continue;
      if (w.routeGroup[k].some(g => usedIn(st, w.routeP[g].i))) continue;
      sp++; skippedAt = w.routeP[k];
    }
    return { pi: 0, oi: 0, sp, so, skippedAt, ci: 0, ne: null };
  }
  function skipCheckTurned(w, path, events, ignore) {
    routeIndex(w);
    const ps0 = path.filter(Boolean), usedAll = new Set();
    for (const p of ps0) for (const i of p.used) usedAll.add(i);
    for (let t = 1; t < ps0.length; t++) for (const o of crossedTurned(w, ps0[t - 1], ps0[t])) {
      if (!PORTALK[o.kind]) continue;
      const k = w.routeK.get(o.i);
      if (k === undefined || usedAll.has(o.i) || (ignore && ignore.has(o.i)) || noEffect(o, ps0[t])) continue;
      if (w.routeGroup[k].some(g => usedAll.has(w.routeP[g].i))) continue;
      const b = w.routeP[k], at = ps0[t];
      return { ok: false, clicks: [], trail: events.filter(e => e.tick <= at.tick), dieAt: at, why: "skipped a portal", killer: b.o,
               skipped: b.d.name + " at x " + Math.round((b.x0 + b.x1) / 2) + " y " + Math.round((b.y0 + b.y1) / 2) };
    }
    return null;
  }

  // A portal shut in by still hazards and blocks: at every spot where the player's box touches it he is dead, so nobody can
  // take it and it is no requirement of the route (a picture of a portal: Honeycrisp's sideways ball portals under the
  // floor's spike row and over the roof's, 2026-12-25: they lay within REACH of the ship, so the whole search ended there
  // as "skipped"). Only portals and hazards no trigger can move. GDLM_FENCED=0 = every portal near the play counts.
  const FENCED = ENV.GDLM_FENCED !== "0";
  function fenced(w, b, st) {
    if (!FENCED || b.groups && b.groups.length || b.o.rot % 90) return false;
    // (a flying player's centre also stays inside his band)
    const h = st && st.mini ? 9 : 15, lo = Math.max(h, st && isFinite(st.floorY) ? st.floorY + h : h), hi = st && isFinite(st.ceilY) ? st.ceilY - h : Infinity;
    const all = w._fence || (w._fence = new Map()), c = all.get(b) || new Map(), key = h + "/" + lo + "/" + hi; if (c.has(key)) return c.get(key);
    all.set(b, c);
    const inn = 4.5, still = near(w, b.x0).concat(near(w, b.x1)).filter(q => (q.kind === "hazard" && !q.r || q.kind === "solid" && !q.oneway) && !(q.groups && q.groups.length) && !(q.o.rot % 90));
    let out = still.length > 0;
    for (let x = b.x0 - h + 0.5; out && x < b.x1 + h; x += 2) for (let y = Math.max(lo, b.y0 - h + 0.5); y < b.y1 + h && y <= hi; y += 2)
      if (!still.some(q => { const m = q.kind === "solid" ? inn : h; return x + m > q.x0 && x - m < q.x1 && y + m > q.y0 && y - m < q.y1; })) { out = false; break; }
    c.set(key, out); return out;
  }

  function noEffect(b, st, w) {
    if (b.trap) return true;   // a trap portal (TRAPS)
    if (w && fenced(w, b, st)) return true;
    if (!st) return false;
    // switched off by a toggle as the run goes by: nothing there to take (the start lane of a level with lives: a respawn
    // teleport per checkpoint, each off until its checkpoint is reached; TowerOfSkill and Hellgate with lives, 2026-12-23)
    if (st.off && b.groups && b.groups.some(g => st.off[g])) return true;
    if (b.kind === "mode") return b.d.mode === st.mode;
    if (b.kind === "speed") return b.d.speed === st.sp;
    if (b.kind === "gravity") return b.d.grav !== 0 && b.d.grav === st.grav;
    if (b.kind === "size") return !!b.d.mini === !!st.mini;
    if (b.kind === "dual") return !!b.d.dual === !!st.p2;
    return false;
  }

  // The user's no-skip rule on a finished route (path by tick): a portal group passed with none of it taken
  // (PHYSICS.md "No secret ways"). Returns a stuck result, or null when the route is clean. Orbs, pads and dash
  // orbs are NOT requirements (the user, 2026-11-24: "skipping an orb or a dash is not bad, sometimes they are
  // actually fake and should be avoided. Unlike portals or whole paths"); opts.orbs: true also reports an orb/pad
  // the player's box came within NEARBY units of and left unused (a warning for level design, not a failure).
  // ignore: object indices that are not requirements (portals the sweep found out of reach); without it every
  // portal the route passes untaken counts (solveAny then hands the level to the sweep, which knows reach)
  function skipCheck(w, path, events, ignore, opts) {
    if (w.trig && w.trig.queue && w.trig.queue.rots.length) return skipCheckTurned(w, path, events, ignore);
    const by = kinds => w.items.filter(b => kinds.includes(b.kind)).sort((a, b) => a.x1 - b.x1);
    const P = by(["mode", "gravity", "speed", "size", "teleport", "dual"]), O = by(["orb", "pad"]);
    // step() keeps s.used to objects near the player, so what a run fired is the union over its whole path
    // (difficulty session, 2026-11-23: end.used alone had lost almost every portal and orb)
    const ps0 = path.filter(Boolean), end = ps0[ps0.length - 1], usedAll = new Set();
    for (const p of ps0) { for (const i of p.used) usedAll.add(i); if (p.p2) for (const i of p.p2.used) usedAll.add(i); }
    const stuck = (b, why) => { const at = ps0.find(p => p.x >= (b.x0 + b.x1) / 2) || end;
      return { ok: false, clicks: [], trail: events.filter(e => e.tick <= at.tick), dieAt: at, why, killer: b.o, skipped: b.d.name + " at x " + Math.round((b.x0 + b.x1) / 2) }; };
    const eff = b => b.kind + ":" + (b.d.mode || "") + ":" + (b.d.grav != null ? b.d.grav : "") + ":" + (b.d.speed != null ? b.d.speed : b.d.name), cx = b => (b.x0 + b.x1) / 2;
    const SG = forkGroups(w, P, stackGroups(P, eff, (b, c) => Math.abs(cx(c) - cx(b)) < 30));
    for (let k = 0; k < P.length; k++) { const b = P[k];
      if (!end || end.x < b.x1 + 15 || usedAll.has(b.i) || (ignore && ignore.has(b.i))) continue;
      if (SG[k].some(m => P[m] !== b && usedAll.has(P[m].i))) continue;
      if (noEffect(b, ps0.find(p => p.x >= cx(b)), w)) continue;
      return stuck(b, "skipped a portal");
    }
    if (!(opts && opts.orbs)) return null;
    const NEARBY = 15, h = 15;
    for (const b of O) {
      if (usedAll.has(b.i)) continue;
      const close = ps0.some(p => p.x >= b.x0 - 30 && p.x <= b.x1 + 30 && p.x + h > b.x0 - NEARBY && p.x - h < b.x1 + NEARBY && p.y + h > b.y0 - NEARBY && p.y - h < b.y1 + NEARBY);
      if (close && !decoy(w, ps0, b)) return stuck(b, "skipped an orb/pad");
    }
    return null;
  }

  // A decoy orb or pad: taking it kills, whatever you press after (Hexagon Force's yellow orb at block 553.7 sends
  // the cube into the ceiling spikes, every way; the routes through take 551.5 -> 556.0 or 558.4 instead). The level
  // does not "clearly mean you to take" it, so passing it is no secret way. Checked by an exhaustive held/not-held
  // search from a block before it: decoy when no state that took it gets DECOY_PAST units past it. Runs only for an
  // orb the route left unused beside it (rare), ~1k states over ~100 ticks.
  const DECOY_PAST = 90;
  function decoy(w, ps0, b) {
    const i0 = ps0.findIndex(p => p.x >= b.x0 - 45);
    if (i0 < 0) return false;
    const start = ps0[Math.max(0, i0 - 1)], goal = b.x1 + DECOY_PAST;
    let front = [{ s: clone(start), h: false, took: false }], n = 0;
    while (front.length && n++ < 2000) {
      const nx = new Map();
      for (const f of front) for (const h of [false, true]) {
        const r = step(w, clone(f.s), { press: h && !f.h, held: h });
        if (r.dead) continue;
        const took = f.took || usedIn(r, b.i);
        if (took && r.x >= goal) return false;            // a way on after taking it: a real requirement
        if (!took && r.x > b.x1 + 30) continue;           // past it untaken: no longer a candidate
        const key = [Math.round(r.y * 2), Math.round(r.vy * 4), r.grav, r.mode, h ? 1 : 0, h && r.hDead ? 1 : 0, r.grounded ? 1 : 0, took ? 1 : 0].join(",");
        if (!nx.has(key)) nx.set(key, { s: r, h, took });
      }
      front = [...nx.values()];
      if (front.length > 20000) return false;             // too big to tell: keep the requirement
    }
    return true;
  }

  // Cube-only levels use the exact solver (it also gives timing windows); anything else, or a
  // level too big for it, uses the sweep.
  function solveAny(w, opts) {
    ENV = envSnap();
    const modes = w.hasDual || w.items.some(b => b.kind === "mode" && b.d.mode !== "cube");
    // opts.coarse (layoutcheck, the bench): straight to the coarse sweep -- the exact solver's route needs every click's
    // window replayed tick by tick (firmUp) and a skip check, ~8 s of a 9.5 s staircase piece where the coarse sweep alone
    // takes 0.5 s (tools/solvebench.js, PERF.md "The cloud bench"); the natural plan re-times the presses after anyway
    if (!modes && !(opts && opts.coarse)) {
      // the exact solver only counts presses: its route may skip a portal or orb (a secret way); then the
      // ranked sweep, which takes them when any route can, decides
      try { const r = solve(w, Object.assign({ maxStates: 3000000 }, opts));
        if (r.ok && firmUp(w, r) && ((opts && opts.allowSkips) || !skipCheck(w, run(w, r.events).path, r.events))) return r; } catch (e) { /* too big: sweep */ }
    }
    if (opts && (opts.coarse !== undefined || opts.every || opts.start || opts.goal)) return solveSweep(w, opts);
    // a level that answers presses and hits (listeners: a fight) keeps a front per monster state, so every frame's search
    // takes minutes where every tenth frame's takes a second (a boss with 5 lives: 0.5 s against over 5 min, 2026-12-24)
    if (w.trig && w.trig.listen) return solveSweep(w, Object.assign({}, opts, { coarse: true }));
    // every frame first (its route has the fewest presses). It keeps one run of many near twins, so it can lose the one that
    // fits a tight gap: GDLM 76, a UFO gap at block 136, where every tenth frame gets through. So a second look when it dies
    const r = solveSweep(w, opts);
    if (r.ok || r.timeout) return r;
    const c = solveSweep(w, Object.assign({}, opts, { coarse: true, noFallback: true }));
    return c.ok ? c : r;
  }

  // solve() merges near-twin states (y to 0.5, vy to 0.25) to stay fast, so a click's window can
  // hold ticks that only a twin survives (the difficulty session's triple spike + orb: window
  // 429-450, real 440-450, the picked 439 died). Replay every tick of every window with the rest
  // of the plan; keep the run of ticks that really clear, the click in its middle. False if a
  // click has none (then solveAny falls back to the sweep, an exact replay).
  function firmUp(w, r) {
    const ev = r.events;
    const clears = list => { const q = run(w, list); return q.done || (!q.dead && q.end && q.end.x >= w.endX); };
    for (const c of r.clicks) {
      const i = ev.findIndex(e => e.tick === c.tick && e.type === c.type);
      if (i < 0) continue;
      const auto = c.type === "press" && ev[i + 1] && ev[i + 1].type === "release" && ev[i + 1].tick === c.tick + 1 ? i + 1 : -1;
      const prevT = i > 0 ? ev[i - 1].tick : -1, nextT = ev[(auto > 0 ? auto : i) + 1] ? ev[(auto > 0 ? auto : i) + 1].tick : Infinity;
      const ok = [];
      for (let t = Math.max(c.lo, prevT + 1); t <= c.hi && t + (auto > 0 ? 1 : 0) < nextT; t++) {
        const list = ev.map(e => Object.assign({}, e));
        list[i].tick = t; if (auto > 0) list[auto].tick = t + 1;
        if (clears(list)) ok.push(t);
      }
      if (!ok.length) return false;
      // the run of good ticks holding the pick, else the longest
      const runs = []; ok.forEach(t => { const l = runs[runs.length - 1]; if (l && l[1] === t - 1) l[1] = t; else runs.push([t, t]); });
      const best = runs.find(([a, b]) => a <= c.tick && c.tick <= b) || runs.reduce((m, x) => (x[1] - x[0] > m[1] - m[0] ? x : m));
      const t = Math.floor((best[0] + best[1]) / 2);
      c.lo = best[0]; c.hi = best[1]; c.ms = Math.round((best[1] - best[0] + 1) / C.TPS * 1000);
      ev[i].tick = t; if (auto > 0) ev[auto].tick = t + 1; c.tick = t;
    }
    return clears(ev);
  }

  // the rest of a level from a given state (e.g. after a hand-made stretch): events have absolute ticks
  const solveFrom = (w, state, opts) => solveSweep(w, Object.assign({}, opts, { start: state }));

  Object.assign(GD, { PHYS: C, SPEEDS, ROT_LAG, poseOf, PoseCache, nextCeil, orbTouch, makeWorld, pieceWorld, playWorld, frameWorld, worldXY, progressX, maxTicksOf, startState, cloneState: clone, firedAll, STATE_REFS, step, run, solve, solveSweep, SWEEPSTATS, aimTable, solveAny, solveFrom, posedObjects, nearDyn, randPick, skipCheck, fenced, coinList, coinCount });
})(typeof module !== "undefined" ? module.exports : (window.GD = window.GD || {}));
