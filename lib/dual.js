// Dual mode: two players, one button. Used by lib/physics.js's step() whenever a level has dual
// portals (286 on, 287 off); a level without them never comes here.
//
// What GD 2.2 does (iArtie/GD-2.2081-Decompiled, GJBaseGameLayer: toggleDualMode, playerWillSwitchMode,
// flipGravity, the DualPortal / SoloPortal cases of collisionCheckObjects; PlayerObject::copyAttributes):
// - the dual portal spawns player 2 as a copy of player 1 (position, mode, size, speed, y speed) with
//   gravity flipped (spawnFromPlayer -> flipGravity, which halves y speed);
// - both players get the same input and the same x; triggers fire once; either one dying is a death;
// - mode and size portals switch ONLY the player that touches them (switchToFlyMode(player, ...));
//   a player switching into the mode the other one is in gets the other's gravity flipped
//   (playerWillSwitchMode: ship, cube, ball, UFO, robot, spider, swing -- the decompile lists no wave
//   case; UNCHECKED whether that is real or a decompiler gap);
// - a gravity flip from a portal, a blue or green orb, a gravity dash orb or a blue pad goes through
//   GJBaseGameLayer::flipGravity: while both players are in the same mode the other one is flipped the
//   opposite way, so they stay mirrored. Ball taps, swing flips and spider teleports flip only their own
//   player (PlayerObject::flipGravity);
// - two balls BOUNCE off each other (checkRepellPlayer): both balls with the same gravity, one on a surface, the other in the air and its
//   middle less than half the two boxes + 5 away: the one in the air is turned round and leaves at speed 2 (repel() below; seen in GD in
//   Hexagon Force, 2026-12-24, ticks 12791 and 12868; not in a two-player level; GDLM_BALLBOUNCE=0 = off);
// - the solo portal ends dual; the player that touched it is the one that goes on (player 1 copies
//   player 2's attributes when player 2 touched it);
// - in dual every mode has a floor and a roof (checkCollisions treats dual like a flying mode). Its height
//   (updateDualGround) is not in the decompile: the larger of the two players' mode bands, cube and robot
//   300 like the ship. MEASURED for the cube: the user's GDLM 63 run (2026-11-24_02-13-32.mkv, 88.0 s) shows
//   9.9 blocks floor to roof (+-2%); ball/spider/mixed-mode heights are still the assumption. Its centre is the DUAL PORTAL for the whole dual part: processCameraObject
//   hands GD's ground code the dual portal (m_lastActivatedPortal2) instead of a mode portal touched in dual.
//   (Re-centring on one player's ship portal opened a gap above Hexagon Force's corridor: the solve flew over
//   its spike ceiling at block 432 and died at 499.)
// Player 1's fields stay at the top of the state (so every tool that reads s.y still works); player 2's
// own fields live in s.p2, a fresh object every tick (states share it safely, as clone() is shallow).
(function (GD) {
  "use strict";
  // fields both players share: one x, one clock, one set of triggers, one run
  const P2FRESH = !(typeof process !== "undefined" && process.env && process.env.GDLM_P2FRESH === "0");
  // ... and a teleport portal player 1 has been through (Power #1 91791295 in GD, 2026-12-29, 7128: player 2, a tick old, is 6 higher, at the exit; player 1 goes on). GDLM_P2FRESHTP=0 = used for both
  // ... and an orb player 1 has taken, on the very tick the dual starts too: the next press gives it to player 2 (Tartarus 59075347 in GD, 2026-12-31, 8987-8990, a blue one). ONE sighting; pads are UNMEASURED. GDLM_P2FRESHORB=0 = used for both
  const LOCK2DROP = typeof process === "undefined" || !process.env || process.env.GDLM_LOCK2DROP !== "0";
  const P2FRESHORB = typeof process === "undefined" || !process.env || process.env.GDLM_P2FRESHORB !== "0";
  // ... but not one player 1 met on the very tick the dual started: that one counts for both (Power #1 in GD, 2026-12-29, 8597: a teleport's exit inside both portals, player 2 stays upside down). GDLM_P2SAMETICK=0 = player 2 is turned by it too
  const P2SAMETICK = typeof process === "undefined" || !process.env || process.env.GDLM_P2SAMETICK !== "0";
  const P2FRESHTP = typeof process === "undefined" || !process.env || process.env.GDLM_P2FRESHTP !== "0";
  // what belongs to the level, not to one player: points, counters, sequences, where area moves stand, who listens for touches (Project Muse 31912642 in GD, 2026-12-29, two plays, 877:
  // player 2 passes a -1000, the score check two ticks on switches the spike on; ours forgot his points). GDLM_DUALITEMS=0 = each player's own, player 2's lost
  const LEVEL = typeof process !== "undefined" && process.env && process.env.GDLM_DUALITEMS === "0" ? [] : ["it", "cnt", "cntDone", "seqI", "afs", "tlis", "scE", "scR"];
  const SHARED = ["tick", "x", "sp", "fired", "tp", "off", "offDone", "tnext", "stopped", "lockAt", "nfire", "pend", "tgt", "paused", "psum", "fol", "dead", "done", "why", "killer", "dualBand", "dualY", "dualPY", "dualFree", "noCtl2", "unl", "gm2", "wcM", "wcX", "p2"].concat(LEVEL);
  // the shared fields player 2's step may change (triggers it fires), copied back to player 1
  const BACK = ["sp", "fired", "tp", "off", "offDone", "tnext", "stopped", "lockAt", "nfire", "pend", "tgt", "paused", "psum", "fol", "noCtl2", "unl"].concat(LEVEL);
  const isShared = {}; for (const k of SHARED) isShared[k] = 1;
  // player 2 keeps player 1's object shape (shared fields there but undefined), so stepOne sees one hidden class for
  // both players: built key by key it was a second shape every tick (PERF.md "One state shape")
  const own = (api, s) => { const o = api.clone(s); for (let i = 0; i < SHARED.length; i++) o[SHARED[i]] = undefined; return o; };
  // a player switching into the other's mode takes the opposite gravity (no wave case in the decompile)
  const MIRROR_MODES = { ship: 1, cube: 1, ball: 1, ufo: 1, robot: 1, spider: 1, swing: 1 };
  // a cube's or ball's band in dual is 9 blocks high, not 10 / 8 (all 7 such stretches of the community plays in GD, 2026-12-25: the camera rests
  // at 135 over the floor and the players turn at 270 less their half size; Mirage 151267978's balls passed the roof we had at 240). A robot:
  // below. GDLM_DUAL270=0 = 300 / 240
  // ... a robot too: with a robot and a robot or a cube the camera rests at 135, 405, 195 and 555 in GD, an odd number of blocks each time (Plasma Pulse Finale 38655495, 9376; Demon #3 27786218, 10901 and 11357; 45866767, 8311;
  // 91791295, 8599), and in two showcases of Plasma (2021, 2024) its cube stands under a roof at 270 and jumps off it. GDLM_ROBOT270=0 = 300
  const ROBOT270 = typeof process === "undefined" || !process.env || process.env.GDLM_ROBOT270 !== "0";
  const bandOf = (api, m) => api.DUAL270 && (m === "cube" || m === "ball" || ROBOT270 && m === "robot") ? 270 : api.BAND[m] || 300;

  const DUALFREEIN = typeof process === "undefined" || !process.env || process.env.GDLM_DUALFREEIN !== "0";
  function setBand(api, s, y) {
    // a dual portal in free mode (key 111) sets no band: a player falls on past where its floor would be (Treasure 116662608 in GD, tick 486). GDLM_DUALFREE=0 = a band
    if (s.dualFree) { s.floorY = 0; s.ceilY = Infinity; s.split = false; if (s.p2) { s.p2.floorY = 0; s.p2.ceilY = Infinity; } return; }
    const H = Math.max(bandOf(api, s.mode), s.p2 ? bandOf(api, s.p2.mode) : 0);
    const f = Math.max(0, Math.floor((y - H / 2) / 30) * 30);
    // GDLM_ROOMS (knowledge/levels/glungus_rooms.md #11): player 1 teleported out of the dual band (a 3022 moves player 1
    // only: GLUNGUS's hockey room leaves player 2 in a corridor as the goalie) keeps no band of its own, player 2 keeps the band
    if (api.ROOMS && s.p2 && (s.y < f - 60 || s.y > f + H + 60)) { s.floorY = 0; s.ceilY = Infinity; s.split = true; }
    else { s.floorY = f; s.ceilY = f + H; s.split = false; }
    if (s.p2) { s.p2.floorY = f; s.p2.ceilY = f + H; }
  }

  // what the player that just stepped (a) does to the other one (b)
  function cross(api, a, b) {
    if (a.lflip && b.mode === a.mode && b.grav === a.grav) api.flip(b);
    if (a.modeIn && MIRROR_MODES[a.mode] && b.mode === a.mode && b.grav === a.grav) api.flip(a);
  }

  // two balls that meet bounce off each other: with the same gravity, one on a surface and the other in the air closer than their two
  // radii + 5, the one in the air is turned round and leaves at speed 2 (GD's checkRepellPlayer; Hexagon Force ticks 12791 and 12868 in
  // GD, 2026-12-25: 22.95 and 21.97 apart, limit 23 for two mini balls). GDLM_BALLBOUNCE=0 = they pass through each other
  const BALLPAIR = typeof process === "undefined" || !process.env || process.env.GDLM_BALLPAIR !== "0";
  function repel(api, a, b) {
    if (a.mode !== "ball" || b.mode !== "ball" || a.dead || b.dead) return;
    // both landing on one tick: player 2 is turned round, and goes on counting as standing until it lands again, so a player 1 that taps near it is turned back (Demon #3 27786218
    // in GD, 2026-12-29: 12524, then 12525 and 12532; not at 12246 and 12344, where player 2 had been turned in the air). GDLM_BALLPAIR=0 = no bounce then
    if (b.repT && b.grounded) b.repT = 0;
    const stood = !!b.grounded || BALLPAIR && !!b.repT, pair = BALLPAIR && a.grounded && b.grounded;
    if (a.grav !== b.grav || !pair && !a.grounded === !stood) return;
    if (Math.abs(a.y - b.y) >= 15 * ((a.mini ? 0.6 : 1) + (b.mini ? 0.6 : 1)) + 5) return;
    const air = a.grounded ? b : a;
    if (pair) { b.repT = 1; b.grounded = false; }
    api.flip(air); air.vy = -2 * air.grav;
  }

  // a two-player level (header kA10): each player has a button of his own, and player 2 starts as player 1 is, gravity not turned (sky highway 150404577 in GD, 2026-12-28,
  // 529: both ships fall on alike; player 1's button, down from 556, lifts only him). A route's one button is played on both (tools/ladderplay.js presses both), so a
  // search stays one button's; w.alone2 = a recording where only player 1's was pressed. A flip of one is not mirrored in the other (a GUESS, from the start). GDLM_TWOPLAYER=0 = as in any level
  const TWOPLAYER = typeof process === "undefined" || !process.env || process.env.GDLM_TWOPLAYER !== "0";
  // ... unless the route has presses of player 2's own (events with p2: true; GD.run and tools/floodroute.js then step with own2): Project Muse 31912642, a rhythm level, asks
  // player 2 for its notes while player 1's button would earn a miss. UNMEASURED in a dual until its play. GDLM_OWN2=0 = one button on both
  const OWN2 = typeof process === "undefined" || !process.env || process.env.GDLM_OWN2 !== "0", button2 = inp => ({ press: !!inp.p2press, held: !!inp.p2held, spNow: !!inp.p2spNow, of2: true });
  // ... unless the press is player 1's own tap, off a ledge or at the band's edge: he is turned by it first, and the orb of player 2 then finds him turned already (Tartarus 59075347 in GD, 2026-12-31,
  // 9100: -3.186; 12261: 11 ticks off a ledge, 2.549). GDLM_LINKTAP=0 = the orb first, and his tap turns him back
  const LINKTAP = typeof process === "undefined" || !process.env || process.env.GDLM_LINKTAP !== "0";
  const LINKPRESS = typeof process === "undefined" || !process.env || process.env.GDLM_LINKPRESS !== "0";
  // an orb player 1 comes to with the button still down turns player 2 before he moves in that same step: GD's player 1 has finished his step, the orb with it, when player 2's starts; the simulation takes such an
  // orb at the start of the next step (Tartarus 59075347 in GD, 2026-12-31, 8991: player 2, who had just taken one himself, vy -1.912, not -4.460; Fexty 25449475, 11089). GDLM_LINKHOLD=0 = a tick later
  const LINKHOLD = typeof process === "undefined" || !process.env || process.env.GDLM_LINKHOLD !== "0";
  // ... and one player 2 came to turns player 1 before his next move (the same play, 9023: a blue orb at a teleport's exit; Fexty 25449475, 11015). GDLM_LINKHOLD2=0 = after it
  const LINKHOLD2 = typeof process === "undefined" || !process.env || process.env.GDLM_LINKHOLD2 !== "0";
  // will a, who has the button down and unspent, take an orb that turns b as his next step begins
  function heldFlip(w, a, b, stepOne, api) {
    if (!a.ring || a.dead || a.mode !== b.mode || a.grav === b.grav) return false;
    const F = w.flipOrbs || (w.flipOrbs = w.items.filter(o => o.kind === "orb" && (o.d.act === "blue" || o.d.act === "green" || o.d.act === "dash" && o.d.flip)));
    if (!F.some(o => (o.dyn || o.x1 > a.x - 45 && o.x0 < a.x + 45) && !a.used.includes(o.i))) return false;
    const z = api.clone(a); z.p2 = null; z.lflip = false; stepOne(w, z, { press: false, held: true });
    return !!z.lflip && / orb$/.test(z.act || "") && z.grav === b.grav;
  }
  const SOLOTURN = typeof process === "undefined" || !process.env || process.env.GDLM_SOLOTURN !== "0";
  const SOLOUSED = typeof process === "undefined" || !process.env || process.env.GDLM_SOLOUSED !== "0";
  const BOTHFLIP = typeof process === "undefined" || !process.env || process.env.GDLM_BOTHFLIP !== "0";
  const DASHPAIR = typeof process === "undefined" || !process.env || process.env.GDLM_DASHPAIR !== "0";
  const SOLOFIRST = typeof process === "undefined" || !process.env || process.env.GDLM_SOLOFIRST !== "0";
  // each player has its own x: the jump snap moves only the one that lands, and GD never puts the two back together (91791295 in GD, 2026-12-29, 7171: a cube held on
  // two blocks goes 1 further every tick, 109 in all, beside a spider; 9787477, 13018 and 13021: +1 for player 2, three ticks later +1 for player 1; 151297066, 8321: 1.49
  // for player 2 only). A teleport of player 1 takes both along, as before (UNMEASURED). GDLM_DUALOWNX=0 = player 2 at player 1's x
  // a group locked to the player's x goes by player 1's, also for what player 2 meets (Power #1 91791295 in GD, 2026-12-29, 7817: player 2, 109 ahead, teleports up to the block that rides with player 1,
  // 661.5; by its own x it missed it). GDLM_LOCKP1=0 = by player 2's own x
  const LOCKP1 = typeof process === "undefined" || !process.env || process.env.GDLM_LOCKP1 !== "0";
  const DUALOWNX = typeof process === "undefined" || !process.env || process.env.GDLM_DUALOWNX !== "0";
  // the options trigger's key 160 "unlink dual gravity": 1 = a flip of one player no longer turns the other, and a dual that starts gives player 2 player 1's gravity; -1 = linked
  // again (Monday October 26th 151297066 in GD, on from x 6030: 6418, 8933 and 9020, a green orb each and each turned once; linked, the shared dash orb of Power #4 turns both twice). GDLM_UNLINK=0 = always linked
  const UNLINK = typeof process === "undefined" || !process.env || process.env.GDLM_UNLINK !== "0", free = s => UNLINK && s.unl;
  // split into two while player 1 stands on something: player 2 is player 1's step of that tick as if nothing held it, turned round, so it leaves the surface at once with its first
  // gravity step taken towards it (12 splits of 11 levels in GD, 2026-12-30; Artificial Ascent 27122654, 8489: 141 -> 141.048, vy -0.215). On the level's own ground it cannot go in:
  // from 0 a tick later (Shadow #1 26949498, 453). GDLM_DUALDROP=0 = it stands one tick
  const P2NODASH = typeof process === "undefined" || !process.env || process.env.GDLM_P2NODASH !== "0";
  const OLDMODE2 = typeof process === "undefined" || !process.env || process.env.GDLM_OLDMODE2 !== "0", kindAt = (w, i) => { const M = w.kindI || (w.kindI = new Map((w.base || w).items.map(b => [b.i, b.kind]))); return M.get(i); };
  // ... and a spider that has just been teleported onto it, still with the teleport's 1 (Firework 75206202 in GD, 2027-01-01, 15859: 471.9 -> 472.154, vy -1.129), or that teleports and stands within the tick itself (the next play, 15860: the same numbers). Other modes landing on that very tick UNMEASURED. GDLM_DROPLAND=0 = it stands one tick
  const DROPLAND = typeof process === "undefined" || !process.env || process.env.GDLM_DROPLAND !== "0";
  const P2SLOPETIME = typeof process === "undefined" || !process.env || process.env.GDLM_P2SLOPETIME !== "0";
  const DUALDROP = typeof process === "undefined" || !process.env || process.env.GDLM_DUALDROP !== "0";
  function dropFirst(api, stepOne, w, s, c, x0, y0, held, vy0) {
    if (y0 <= (s.mini ? 9 : 15) + 0.001) return;
    const t = api.clone(s); api.flip(t); t.p2 = null; t.x = x0; t.y = y0; t.vy = vy0; t.grounded = false; t.dualReq = 0;
    stepOne(w, t, { press: false, held });
    if (t.dead || t.grounded || t.mode !== s.mode || Math.abs(t.y - y0) > 0.5) return;
    let v = t.vy;
    // a ship and a UFO fall by the plain level's bugged rule (2g in world terms), judged by player 1's own gravity: 0.069 off a floor, not 0.103 (8660411, 26787: one ship)
    if ((s.mode === "ship" && !held || s.mode === "ufo") && !(w.base || w).fixGrav) v = Math.round(v * (s.grav === 1 ? 2 / 3 : 1.5) * 1000) / 1000;
    c.y = 2 * y0 - t.y + (t.vy - v) * 0.225; c.vy = v; c.grounded = false;
  }
  const SOLOFREE = typeof process === "undefined" || !process.env || process.env.GDLM_SOLOFREE !== "0";
  // a two-player level is no exception: player 2 starts turned against player 1 (GRIEF 149992717 in GD, 2026-12-30, 22344: a wave upside down, player 2 the right way up; Project Muse 31912642, tick 1). Sky highway's
  // starts alike because its options trigger with key 160 at x 225 has unlinked them (GDLM_DSTART). GDLM_TWOSTART=0 = alike in every two-player level
  // ... and a button that is down as the dual starts is not down for player 2: his counts from its next press on (the same play, 22344-22428: one button on both, held from before the dual; player 1's
  // wave flies on as held, player 2's as let go, and as a cube he stands on the floor and does not jump). GDLM_BTNLATE=0 = held for both
  const BTNLATE = typeof process === "undefined" || !process.env || process.env.GDLM_BTNLATE !== "0";
  // ... and as the dual ends with player 1 taking player 2's place he takes his button too: player 2's was up, player 1's still down, and he flies on as let go till his next press
  // (the same level, 28340-28342). ONE sighting; the other way round (player 2's down, player 1's up) UNMEASURED, left as player 1's. GDLM_BTNSOLO=0 = his own button
  const BTNSOLO = typeof process === "undefined" || !process.env || process.env.GDLM_BTNSOLO !== "0";
  const lateButton = (q, i) => { if (!i.press && i.held) return { press: false, held: false, spNow: i.spNow }; q.btnUp = false; return i; };
  const TWOSTART = typeof process === "undefined" || !process.env || process.env.GDLM_TWOSTART !== "0";
  const DSTART = typeof process === "undefined" || !process.env || process.env.GDLM_DSTART !== "0";
  // each player has his own gravity scale: a gravity trigger (2066) from before the dual is player 1's, player 2 starts at the plain one (Astro 139882519 in GD, 2026-12-30, 10032 on: 0.129 a tick beside 0.106);
  // key 200 = player 2 only, 138 = player 1 only, neither = both (from the decompile, UNMEASURED in a dual). GDLM_GRAV2=0 = player 2 has player 1's, and no trigger reaches him
  const GRAV2 = typeof process === "undefined" || !process.env || process.env.GDLM_GRAV2 !== "0";
  // a teleport of one player leaves the other where he is: GD never brings the two together (Haunted #2 110398067 in GD, 14588: player 2 alone goes 256 on, 253.59 apart ever after;
  // player 1 alone teleported is the same rule read the other way, UNMEASURED). GDLM_KEEPX2=0 = player 2 gets player 1's x after any teleport
  const P2OLDHOLD = typeof process === "undefined" || !process.env || process.env.GDLM_P2OLDHOLD !== "0";
  const KEEPX2 = typeof process === "undefined" || !process.env || process.env.GDLM_KEEPX2 !== "0";
  function dualStep(w, s, inp, stepOne, api) {
    if (s.dead || s.done) return s;
    const x0 = s.x, t0 = s.tick, d0 = s.tpd, v0 = s.sp, p2 = s.p2, y00 = s.y, vy00 = s.vy, stood = s.grounded, twoP = TWOPLAYER && (w.base || w).twoPlayer;
    const used0 = s.p2 ? null : s.used.slice();
    api.p1y = y00; api.p2xy = p2 ? [p2.x !== undefined ? p2.x : s.x, p2.y, p2] : null;
    s.p2 = null; s.lflip = s.modeIn = false; s.dualReq = 0; s.gm2 = undefined;
    const pre = LINKPRESS && p2 && !free(s) && !twoP && inp.press && !s.grounded && !(LINKTAP && s.mode === "ball" && (s.og || s.heT >= s.tick - 3)) ? api.clone(s) : null;
    if (LINKHOLD2 && p2 && p2.ring && inp.held && !inp.press && !twoP && !free(s) && p2.mode === s.mode && p2.grav !== s.grav) {
      const z = api.clone(p2); for (let i = 0; i < SHARED.length; i++) { const k = SHARED[i]; z[k] = s[k]; }
      if (api.CTL2) z.noCtl = !!s.noCtl2; z.x = DUALOWNX && p2.x !== undefined ? p2.x : x0; z.dead = z.done = false; api.trigX = x0; if (LOCKP1) api.lockDX = z.x - x0;
      const f = heldFlip(w, z, s, stepOne, api); api.trigX = null; api.lockDX = 0; if (f) api.flip(s);
    }
    stepOne(w, s, !p2 && s.btnUp && twoP ? lateButton(s, inp) : inp);
    if (p2 && s.modeIn && !api.BAND[s.mode]) s.dualPY = s.portalY;
    let q = null;
    // player 1 meets the solo portal: player 2 is gone before it moves, so what it would touch this tick no longer turns player 1 back
    // (Sakupen Circles 76962930 in GD, 7084: a gravity and a solo portal at once). GDLM_SOLOFIRST=0 = it moves first
    if (p2 && !(SOLOFIRST && s.dualReq === -1 && !s.dead)) {
      q = api.clone(p2);   // every shared field is overwritten next line
      for (let i = 0; i < SHARED.length; i++) { const k = SHARED[i]; q[k] = s[k]; }
      if (api.CTL2) q.noCtl = !!s.noCtl2;   // its own lock (options trigger, key 199)
      q.x = DUALOWNX && p2.x !== undefined ? p2.x : x0; q.tick = t0; q.dead = false; q.done = false; q.why = ""; q.killer = null;
      q.lflip = q.modeIn = false; q.dualReq = 0; if (GRAV2 && s.gm2 !== undefined) q.gmod = s.gm2;
      const again = (b, turn) => { if (DUALOWNX) b.sp = v0; b.orbTurn = turn; api.trigX = x0; if (LOCKP1) api.lockDX = b.x - x0; stepOne(w, b, inp); api.trigX = null; api.lockDX = 0; b.orbTurn = false; if (turn) b.lflip = false; return b; };
      const own2 = BOTHFLIP && !UNLINK && !twoP && s.lflip ? api.clone(q) : null;
      if (!twoP && !free(s)) cross(api, s, q);
      const link = LINKHOLD && !twoP && !free(s) && inp.held, q0 = link && pre ? api.clone(q) : null; const early = link && !s.lflip && heldFlip(w, s, q, stepOne, api); if (early && !q0) api.flip(q);
      if (DUALOWNX) q.sp = v0;   // both move before either meets a speed portal
      api.trigX = x0;   // the triggers go by player 1's x, as it stands before this step
      if (LOCKP1) api.lockDX = q.x - x0;   // ... and a group locked to the player's x stands by player 1
      stepOne(w, q, twoP && q.btnUp ? lateButton(q, OWN2 && inp.own2 ? button2(inp) : inp) : P2OLDHOLD && !twoP && q.btnUp ? lateButton(q, inp) : twoP && OWN2 && inp.own2 ? button2(inp) : twoP && (w.base || w).alone2 ? { press: false, held: false } : inp.spNow2 === undefined ? inp : { press: inp.press, held: inp.held, spNow: inp.spNow2 });
      api.trigX = null; api.lockDX = 0;
      // both players turned by something of their own in one tick: neither turns the other (Monday October 26th 151297066 in GD, 2026-12-29, 6420: a green orb each). GDLM_BOTHFLIP=0 = each turns the other
      // ... but one pink dash orb taken by both turns each twice, so neither goes the other way (Power #4 112995381 in GD, 2026-12-29, 11141: vy -2.59 -> -0.647, a quarter). GDLM_DASHPAIR=0 = once each
      if (own2 && q.lflip && !(DASHPAIR && s.act === "pink dash orb" && q.act === s.act)) { const g = own2.grav; stepOne(w, own2, inp); if (own2.lflip && own2.grav !== g) q = own2; }
      // an orb player 2 takes as the button goes down turns player 1 too before either moves (Erebus 31462941 in GD, 10865). GDLM_LINKPRESS=0 = after its move
      if (pre && q.lflip === 2 && !s.lflip && !s.dead && pre.mode === q.mode && pre.grav === q.grav && s.used.length === pre.used.length) { Object.assign(s, pre); api.flip(s); stepOne(w, s, inp);
        if (q0 && heldFlip(w, s, q, stepOne, api)) q = again(q0, true); }
      else if (early && q0 && !q.lflip && !q.act) { api.flip(q0); q = again(q0, false); }
      if (q.qv) { q.vy /= 4; q.qv = undefined; }
      if (q.sp === v0) q.sp = s.sp;
      for (let i = 0; i < BACK.length; i++) { const k = BACK[i]; s[k] = q[k]; }
      if (!KEEPX2 && s.tpd !== d0) q.x = undefined;
      if (q.dead && !s.dead) { s.dead = true; s.why = "player 2: " + q.why; s.killer = q.killer; }
      if (q.done) s.done = s.done || !s.dead;
      if (!twoP && !free(s)) cross(api, q, s);
      if (q.modeIn && !api.BAND[q.mode]) s.dualPY = q.portalY;
    }
    // dual portals touched this tick
    if (!p2 && s.dualReq === 1) {
      const c = own(api, s);
      // a lock on player 2's button set before he is there is gone when he comes (Haunted #2 110398067 in GD, run18zd: options 2899 with key 199 at x 17835, the dual portal met 11 ticks on; player 2's
      // wave turns with the button on every tick after it). GDLM_LOCK2DROP=0 = still locked
      if (LOCK2DROP) s.noCtl2 = undefined;
      if (api.CTL2) { c.noCtl = !!s.noCtl2; c.noCtlWas = c.noCtl; }
      if (api.ROOMS) c.noCtl = false;   // player 2's controls are its own (GLUNGUS's hockey: player 1 locked, player 2 steered)
      const alike = twoP && !TWOSTART || DSTART && free(s);
      if (!alike) api.flip(c);
      if (GRAV2) c.gmod = undefined;
      // a gravity portal player 1 is already past is new to player 2: GD keeps who has used an object for each player apart (Fexty 25449475 in GD, 2026-12-28,
      // tick 8591: the dual portal met 3 ticks into an upside-down one, player 2 turned by that one the tick after). GDLM_P2FRESH=0 = used for both
      if (P2FRESH) { const G = w.gravI || (w.gravI = new Set(w.items.filter(b => b.kind === "gravity" || P2FRESHTP && b.kind === "teleport").map(b => b.i))); const T = w.telI || (w.telI = new Set(w.items.filter(b => b.kind === "teleport").map(b => b.i))); c.used = c.used.filter(i => !G.has(i) || P2SAMETICK && !used0.includes(i) && !T.has(i)); }
      if (P2FRESHORB) { const O = w.orbI || (w.orbI = new Set(w.items.filter(b => b.kind === "orb").map(b => b.i))); if (c.used.some(i => O.has(i))) c.used = c.used.filter(i => !O.has(i)); }
      // player 2 starts at player 1's whole speed turned round, not at the half a gravity flip leaves (Hexagon Force tick 12687, Blast
      // Processing 11819, Deadlocked 17095 in GD, probe plays 2026-12-25: -5.084 / +5.084 ...). GDLM_DUALVY=0 = half
      if (BTNLATE && twoP && (inp.held || inp.p2held)) { c.btnUp = true; c.wasHeld = c.buffered = c.ring = false; c.lb = 0; }
      // a button already down when he comes while player 1 is locked is not his: it counts for him from the next press on (Gauntlet of Spider #3 133405788 in GD, run18zq, 3450: his controls
      // come back with the button down since 2494, and his ship falls on). For player 1 an old hold counts (some 50 in the plays). ONE sighting. GDLM_P2OLDHOLD=0 = his too
      if (P2OLDHOLD && !twoP && s.noCtl && inp.held) c.btnUp = true;
      if (alike) c.vy = s.vy; else if (api.DUALVY) c.vy = -s.vy;
      // split on the tick player 1 takes a mode portal that comes after the dual one: player 2 is made in the old mode, at the old mode's whole speed, and takes that portal himself on his first step
      // (GD, all four such plays: Firework 75206202, 1640, cube / ball; 19862531, 11053, cube / ship; 119544028, 12669, ship / ball; 91791295, 8598, spider / robot). Where a gravity portal was
      // met on that tick as well he also loses three quarters of his speed on it (the last two: turned and turned back). GDLM_OLDMODE2=0 = made in the new mode
      const M = api.modeWas, fresh = OLDMODE2 && !alike && M && M.s === s && M.t === s.tick - 1 && api.DUALVY ? s.used.filter(i => !used0.includes(i)) : null;
      if (fresh && fresh.some(i => i < M.i && kindAt(w, i) === "dual")) { c.mode = M.mode; c.vy = -M.vy; c.modeIn = false; c.grounded = c.onSlope = false; c.used = c.used.filter(i => i !== M.i); c.qv = fresh.some(i => kindAt(w, i) === "gravity") || undefined; }
      // a dash player 1 is in the middle of is his alone: player 2 falls off at once (Firework 75206202 in GD, 2027-01-01, 7913: vy 0.216, the cube's own). GDLM_P2NODASH=0 = he dashes along
      if (P2NODASH && !alike && s.dashing) c.dashing = false;
      if (DUALDROP && !alike && (stood || DROPLAND && s.mode === "spider") && s.grounded && !s.dead) { if (DROPLAND && s.mode === "spider" && s.act === "teleport") dropFirst(api, stepOne, w, s, c, x0, s.y, !!inp.held, s.grav); else dropFirst(api, stepOne, w, s, c, x0, y00, !!inp.held, stood ? 0 : -vy00); }
      // his time on the slope he is made on starts with him: he leaves it a tick later with the least throw, 0.4 of player 1's (Yatagarasu 28220417 in GD, 2027-01-02, 38377: balls off a
      // steep ceiling slope at -11.836 and -4.734). ONE sighting. GDLM_P2SLOPETIME=0 = player 1's time
      if (P2SLOPETIME && c.slT > 1) c.slT = 1;
      s.p2 = c; s.dualBand = true; s.dualY = s.portalY; s.dualPY = undefined; setBand(api, s, s.dualY);
      // ... and the flyer or spider that comes into a free-mode dual is in free mode too, or an earlier camera offset (offsetBand) lays its own mode's band at the level's ground (Haunted Gauntlet #2 110398067, 13895 in the
      // simulation: a spider at 1937 put at 256). GDLM_DUALFREEIN=0 = the band
      if (DUALFREEIN && s.dualFree && api.BAND[s.mode]) s.freeMode = c.freeMode = true;
      return s;
    }
    if (p2 && (s.dualReq === -1 || (q && q.dualReq === -1))) {
      const by2 = !(s.dualReq === -1);
      // player 1 goes on from player 2's place with its own turn (Bloodlust 42584142 in GD, 2026-12-28, 11381: cubes at 392 and 334 degrees; the tilted ship portal
      // after it is met a tick later). GDLM_SOLOTURN=0 = with player 2's turn
      const turn = SOLOTURN && by2 && q.mode === s.mode ? [s.rot, s.spin] : null;
      // ... and with its own memory of what it has used: a teleport portal only player 2 had met takes him again the tick after (Thinking Space II 119544028 in GD, 2026-12-31,
      // 13022-13023: 639.26 -> 625.00). GDLM_SOLOUSED=0 = with player 2's
      const used1 = SOLOUSED && by2 ? [...s.used, ...q.used.filter(i => { const b = (w.soloI || (w.soloI = new Set(w.items.filter(b => b.kind === "solo" || b.kind === "dual").map(b => b.i)))); return b.has(i) && !s.used.includes(i); })] : null;
      if (by2) { const keep = own(api, q); for (const k in keep) if (!isShared[k] && !(api.CTL2 && k === "noCtl")) s[k] = keep[k]; if (DUALOWNX && q.x !== undefined) s.x = q.x; }
      if (turn) { s.rot = turn[0]; s.spin = turn[1]; }
      if (used1) s.used = used1;
      if (BTNSOLO && by2 && twoP && OWN2 && inp.own2 && inp.held && !inp.p2held) { s.btnUp = true; s.wasHeld = s.buffered = s.ring = false; s.lb = 0; }
      s.p2 = null; s.dualBand = false; s.dualY = undefined; s.dualFree = false;
      // the band after a solo portal centres on the LAST mode portal either player touched in the dual (GD's one
      // m_lastActivatedPortal), not the survivor's own: GDLM 79's "wave + cube" station, Evgeni's run 2026-11-28 --
      // player 2's cube portal at y 255 put the solo wave's floor at y 90, 3 rows up off the ground (PHYSICS.md "Dual")
      const by = by2 ? q : s, py = s.dualPY != null ? s.dualPY : by.portalY != null ? by.portalY : by.soloY; s.dualPY = undefined;
      // ... and that portal is now the survivor's last portal: a same-mode portal at another height re-bands it (the lab's
      // ship after "ship + cube" fell back to the ground at the next station's ship portal, y 75, in GD's hands-off run)
      s.portalY = py;
      // a solo portal in free mode (key 111) leaves no band, as a dual portal in free mode does (DUALFREE): Force #3 110772842 in GD, 2026-12-30, 12048: an upside-down spider flies on up through
      // the roof the sim kept at 1170, to 1201.8 at least. GDLM_SOLOFREE=0 = a band
      if (SOLOFREE && (by2 ? q : s).soloFree && api.BAND[s.mode]) { s.floorY = 0; s.ceilY = Infinity; s.freeMode = true; }
      else if (api.BAND[s.mode]) { const H = api.BAND[s.mode]; s.floorY = Math.max(0, Math.floor((py - H / 2) / 30) * 30); s.ceilY = s.floorY + H; }
      return s;
    }
    if (q && api.BALLBOUNCE && !(w.base || w).twoPlayer) repel(api, s, q);
    if (q) {
      s.p2 = q;   // q is this tick's own fresh copy: no second copy (its shared fields are stale and never read from p2)
      q.p2 = null;
      // the last mode portal either of them met decides on free mode for both, as it does for one alone (Astro 139882519: a UFO portal with key 111 at 13965; player 2, its controls off,
      // flies on past the roof to a road of its own above a floor of spikes; with a roof every way died at 62.4 %). UNMEASURED. GDLM_DUALMODEFREE=0 = only the dual portal's own
      if (api.DUALMODEFREE && (s.modeIn || q.modeIn)) s.dualFree = s.freeMode = q.freeMode = !!(s.modeIn ? s : q).freeMode;
      // a mode portal in dual changes the band's height (its mode), centred on the dual portal still
      setBand(api, s, s.dualY);
    }
    return s;
  }

  // player 2's part of a solver's state key
  function dualKey(p, slopeKey) {
    return p ? [Math.round(p.y), Math.round(p.vy * 2), p.grav, p.mode, p.mini ? 1 : 0, p.grounded ? 1 : 0, p.ring ? 1 : 0, p.dashing ? 1 : 0, p.swingPend ? 1 : 0, p.lb > 0 ? p.lb : 0, p.hDead ? 1 : 0, slopeKey && p.slT ? Math.min(p.slT, 24) : 0].concat(p.dir ? [p.dir, Math.round(p.x)] : []).join(",") : "";   // lb: the landing buffer (physics fee98db)
  }

  Object.assign(GD, { dualStep, dualKey, dualBandOf: bandOf });
})(typeof module !== "undefined" ? module.exports : (window.GD = window.GD || {}));
