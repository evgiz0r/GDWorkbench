// Object IDs -> what they are, how to draw them, how they collide.
// One grid square is 30 units. x,y in a level are the object's CENTRE; ground top is y=0,
// so a block sitting on the ground is at y=15.
//
// sure:false = not yet confirmed (named from a 2.1-era object list or memory). Confirm by
// seeing it in the user's game (a hitbox-on recording does this best) and flip it to true.
// hit = hitbox {w,h,ox,oy} around the centre, before the object's rotation.
// Sources for numbers: see CLAUDE.md "Physics sources".
(function (GD) {
  "use strict";
  const X = (typeof module !== "undefined" && typeof require !== "undefined") ? require("./objects_extra.js").EXTRA : (GD.EXTRA || {});
  const DECO = (typeof module !== "undefined" && typeof require !== "undefined") ? require("./objects_gd22.js").DECO22 : (GD.DECO22 || []);
  const T = {};
  function def(ids, d) { for (const id of [].concat(ids)) T[id] = Object.assign({ id }, d); }

  // solid blocks (the editor's many block skins share one behaviour)
  def(1, { name: "block", kind: "solid", hit: { w: 30, h: 30 }, sure: true });
  // other block skins come from the OpenGD table (objects_extra.js). Not every block-looking id is
  // solid: 5, 73, 80 have no hitbox there, and Polargeist runs straight through a column of 5s
  // (gdsolver's real-game plan, block 589.5) -- so no blanket "all skins are solid" list here.
  def(40, { name: "slab", kind: "solid", hit: { w: 30, h: 14 }, sure: true }); // centred: Back On Track puts it at y=23, top flush with blocks (gdsolver plan clears only so)
  def(468, { name: "thin line", kind: "solid", hit: { w: 30, h: 1.5 }, sure: false });
  // 45-degree slope, one square, rising to the right before rotation/flip
  def(1338, { name: "slope 45", kind: "slope", hit: { w: 30, h: 30 }, rise: 1, sure: true });
  def(1339, { name: "slope 22", kind: "slope", hit: { w: 60, h: 30 }, rise: 0.5, sure: false });
  // the other slope skins: GD's slopes come in pairs, a 30x30 (45 degrees) and a 60x30 (22.5).
  // OpenGD's table calls them solid or (like 1338 itself) hazard; Blast Processing's wave rides
  // up 309 in its real-game plan. sure:false until each skin is seen in the game.
  [289, 294, 299, 305, 309, 315, 321, 326, 331, 337, 343, 349, 353, 363, 366, 371, 483, 492, 651, 665,
   673, 709, 711, 726, 728, 886, 1341, 1344, 1717, 1723, 1743, 1745, 1747, 1749, 1906].forEach(id => {
    def(id, { name: "slope 45", kind: "slope", hit: { w: 30, h: 30 }, rise: 1, sure: false });
  });
  [291, 295, 301, 307, 311, 317, 323, 327, 333, 339, 345, 351, 355, 364, 367, 372, 484, 493, 652, 666,
   674, 710, 712, 727, 729, 887, 1342, 1345, 1718, 1724, 1744, 1746, 1748, 1750, 1907].forEach(id => {
    def(id, { name: "slope 22", kind: "slope", hit: { w: 60, h: 30 }, rise: 0.5, sure: false });
  });

  // hazards: GD's hitbox is 0.2 x sprite width, 0.4 x sprite height (boxes, not triangles)
  def(8, { name: "spike", kind: "hazard", shape: "spike", hit: { w: 6, h: 12 }, sure: true });
  // small spike: centred box (OpenGD); the old oy -4 was from memory and made lv9 die at 344 (now 383)
  def(39, { name: "small spike", kind: "hazard", shape: "smallspike", hit: { w: 6, h: 5.6 }, sure: false });
  def(103, { name: "medium spike", kind: "hazard", shape: "midspike", hit: (typeof process !== "undefined" && process.env && process.env.GDLM_SPIKE103 === "old") ? { w: 4, h: 7.6, oy: -2 } : { w: 4, h: 8 }, sure: false });   // centred 4 x 8 (2/3 of the big spike, as outline spike 3035): the old oy -2 box (from memory) missed by 2.6 and OpenGD's 7.6 by 0.09 where Clutterfunk in GD died on a downward 103 (probe play 2026-12-12, tick 7223); 4 x 8 touches on that very tick. GDLM_SPIKE103=old = the old box
  // the thorns 458 / 459: OpenGD gives 2.6 x 4.8; Fingerdash in GD (probe play 2026-12-12, tick 1255: obj 458 at 1645.7, 156.5,
  // turned -113) seemed to need twice that, 5.2 x 9.6. REVERTED 2026-12-13: with the rules found since, every Fingerdash log from
  // the start ends as in GD with OpenGD's box (4 of 6 vs 3), while the big box killed gdsolver's real-game plan (lv21 at 54, was
  // 475) and Chaos #2 (4259126, cleared -> 14%) on this same thorn. GDLM_THORN=big = the 5.2 x 9.6 box
  { const old = !(typeof process !== "undefined" && process.env && process.env.GDLM_THORN === "big");
    for (const id of [458, 459]) def(id, { name: "thorn " + id, kind: "hazard", shape: "box", hit: old ? { w: 2.6, h: 4.8 } : { w: 5.2, h: 9.6 }, sure: !old }); }

  // orbs: 36x36 square activation box. Cube velocities in GD units per 1/60 s "frame",
  // as multiples of the speed's jump velocity (yStart).
  const ORB = { w: 36, h: 36 };
  def(36, { name: "yellow orb", kind: "orb", act: "jump", mul: 1, shipMul: 1, color: "#ffe000", hit: ORB, sure: true });
  // 661-664: a small block and slabs that OpenGD's 2.1 table calls hazards. gdsolver names 664 a slab
  // (lv20: the cube lands on its top); as solids the plans get further (lv20 23 -> 32, lv22 71 -> 76).
  def(661, { name: "small block 661", kind: "solid", hit: { w: 15, h: 15 }, sure: false });
  def([662, 663], { name: "slab", kind: "solid", hit: { w: 30, h: 15 }, sure: false });
  def(664, { name: "slab", kind: "solid", hit: { w: 30, h: 15 }, sure: true });
  // 1903-1905: 30x14 like slab 40, also hazards in OpenGD's table; solid gets lv22 76 -> 81 (decoration 78)
  def([1903, 1904, 1905], { name: "slab", kind: "solid", hit: { w: 30, h: 14 }, sure: false });
  // id 143 (GD type 21, the breakable-looking block): a one-way platform. gdsolver measured it in lv13:
  // the cube walks and jumps up through it and lands on its top; it never kills.
  def(143, { name: "one-way block", kind: "solid", oneway: true, hit: { w: 30, h: 30 }, sure: true });
  def(141, { name: "pink orb", kind: "orb", act: "jump", mul: 0.72, shipMul: 0.37, ufoMul: 0.42, ballMul: 0.77, color: "#ff5ad2", hit: ORB, sure: false });
  def(1333, { name: "red orb", kind: "orb", act: "jump", mul: 1.38, shipMul: 1, color: "#ff3030", hit: ORB, sure: true });
  def(84, { name: "blue orb", kind: "orb", act: "blue", mul: 0.8, shipMul: 0.8, color: "#38c8ff", hit: ORB, sure: true });
  def(1022, { name: "green orb", kind: "orb", act: "green", mul: 1, shipMul: 0.7, color: "#40ff60", hit: ORB, sure: false });
  def(1330, { name: "black orb", kind: "orb", act: "black", color: "#555", hit: ORB, sure: false });
  def(1704, { name: "green dash orb", kind: "orb", act: "dash", color: "#40ff60", hit: ORB, sure: true });
  def(1751, { name: "pink dash orb", kind: "orb", act: "dash", flip: true, color: "#ff5ad2", hit: ORB, sure: false });
  def(3004, { name: "spider orb", kind: "orb", act: "spider", color: "#c050ff", hit: ORB, sure: true });

  // pads: touch to fire. Velocity = bump x 16 (per frame).
  def(35, { name: "yellow pad", kind: "pad", act: "jump", bump: 1, shipBump: 1, color: "#ffe000", hit: { w: 25, h: 4 }, sure: true });   // vy 16.000 in cube and ship: probe log of the user's run, 2026-11-26
  def(140, { name: "pink pad", kind: "pad", act: "jump", bump: 0.65, shipBump: 0.35, color: "#ff5ad2", hit: { w: 25, h: 5 }, sure: false });
  def(1332, { name: "red pad", kind: "pad", act: "jump", bump: 1.25, shipBump: 0.63, color: "#ff3030", hit: { w: 29, h: 7 }, sure: true });
  def(67, { name: "blue pad", kind: "pad", act: "blue", bump: 0.8, color: "#38c8ff", hit: { w: 25, h: 6 }, sure: true });
  // bigger than the other pads: in GD (2026-12-25) a ball rolling at it (114044570, tick 7247) is taken 29.21 from its middle and not at 30.51, a
  // falling cube (152343286, 8513) 27.97 away with its feet 5.06 over the middle, a spider at one turned upright (152430888, 8683) 18.37 away and
  // not at 19.41; a cube .14 and .18 inside a pad 29 wide was not taken (137210453, 1930; 152499624, 140), one .71 inside was (152343286, 5067): 28.5 wide, 10.1-10.8 high
  def(3005, { name: "spider pad", kind: "pad", act: "spider", color: "#c050ff", hit: { w: 28.5, h: 10.5 }, sure: true });

  // speed portals (touch): 0.5x 1x 2x 3x 4x. Each its own box, as wide as its arrows (OpenGD's sizes). MEASURED 2026-11-26
  // for 2x and 3x (the user's ToE2, Hexagon Force and Deadlocked probe logs: the speed changes on the exact tick these
  // boxes first reach the player, 6-15 units before the old common 34x44 box did)
  def(200, { name: "0.5x speed", kind: "speed", speed: 0, color: "#ffb020", hit: { w: 35, h: 43.98 } });   // 35 as OpenGD says: 34.54 or more by Lava #2 in GD (2026-12-25), and Ice #3 then dies on GD's tick; the old "34.4 at most" (ToE2, step 3460) was read with the full box a tick after a size portal, where GD still tests the mini one. A box ending exactly at the 44 high one is not met
  def(201, { name: "1x speed", kind: "speed", speed: 1, color: "#30c0ff", hit: { w: 33, h: 56 }, sure: false });
  def(202, { name: "2x speed", kind: "speed", speed: 2, color: "#40ff60", hit: { w: 51, h: 56 }, sure: true });
  def(203, { name: "3x speed", kind: "speed", speed: 3, color: "#ff5ad2", hit: { w: 65, h: 56 }, sure: true });
  def(1334, { name: "4x speed", kind: "speed", speed: 4, color: "#ff3030", hit: { w: 69, h: 56 }, sure: false });

  // gravity portals (touch). Flipping halves vertical speed.
  const GP = { w: 25, h: 75 };
  def(10, { name: "gravity portal (normal)", kind: "gravity", grav: 1, color: "#38c8ff", hit: GP, sure: true });
  def(11, { name: "gravity portal (upside down)", kind: "gravity", grav: -1, color: "#ffe000", hit: GP, sure: true });
  // the green one is a little narrower than the other two: in GD a player 27.45, 27.06 and 27.00 from its middle does not touch it, at 26.78 he
  // does (152343286 ticks 8662 and 8681, 152765343 ticks 814 and 1576, 2026-12-25), so half of it is 11.78-12 wide. Its height: 75.5 or 76 lets every
  // recorded play go on as GD's (151331147 tick 4137 needs over 75), 77 parts 152602754 at 6671
  def(2926, { name: "gravity portal (toggle)", kind: "gravity", grav: 0, color: "#40ff60", hit: { w: 23.8, h: 75.5 }, sure: true });

  // game mode portals. Only cube and ship are simulated; the others stop the run with a note.
  const MP = { w: 34, h: 86 };
  def(12, { name: "cube portal", kind: "mode", mode: "cube", color: "#40ff60", hit: MP, sure: true });
  def(13, { name: "ship portal", kind: "mode", mode: "ship", color: "#ff5ad2", hit: MP, sure: false });
  def(47, { name: "ball portal", kind: "mode", mode: "ball", color: "#ff3030", hit: MP, sure: false });
  def(111, { name: "ufo portal", kind: "mode", mode: "ufo", color: "#ffb020", hit: MP, sure: false });
  def(660, { name: "wave portal", kind: "mode", mode: "wave", color: "#38c8ff", hit: MP, sure: false });
  def(745, { name: "robot portal", kind: "mode", mode: "robot", color: "#e8e4ff", hit: MP, sure: false });
  def(1331, { name: "spider portal", kind: "mode", mode: "spider", color: "#c050ff", hit: MP, sure: false });
  def(1933, { name: "swing portal", kind: "mode", mode: "swing", color: "#ffe000", hit: { w: 33.5, h: 86 }, sure: false });   // 33.5: of 34, 0.23 in does not take it and 0.27 does (152685340, two plays)

  // things with hitboxes that are NOT hazards, so the extra table's "anything else is a hazard"
  // rule must not catch them. Not simulated yet: they either do nothing here or stop the run.
  def([45, 46], { name: "mirror portal", kind: "special", color: "#ffb020", sure: true });       // screen flip only
  def(99, { name: "normal size portal", kind: "size", mini: false, color: "#38c8ff", hit: { w: 31, h: 90 }, sure: false });
  def(101, { name: "mini portal", kind: "size", mini: true, color: "#ff5ad2", hit: { w: 31, h: 90 }, sure: false });
  // dual (lib/dual.js): 286 starts it (a second player, mirrored, same button), 287 ends it
  // the dual portal is wider than the mode portals: player 2 appears 2-3 ticks sooner in GD on Hexagon Force, Blast Processing
  // and Deadlocked (probe logs 2026-12-24), which holds its half width between 20.24 and 20.6
  def(286, { name: "dual portal", kind: "dual", dual: true, color: "#ffb020", hit: { w: 41, h: typeof process !== "undefined" && process.env && process.env.GDLM_DUAL90 === "0" ? 86 : 90 }, sure: true });
  // the solo portal is as wide: in 30 of 30 duals that end in recorded GD plays player 2 is gone a tick or two before a box 34 wide is met; half width 20.49-20.78
  // (2026-12-28, 3979721, 9229228 ...). GDLM_SOLO41=0 = 34 wide
  def(287, { name: "solo portal", kind: "dual", dual: false, color: "#38c8ff", hit: typeof process !== "undefined" && process.env && process.env.GDLM_SOLO41 === "0" ? MP : { w: 41, h: typeof process !== "undefined" && process.env && process.env.GDLM_SOLO90 === "0" ? 86 : 90 }, sure: true });
  // teleport portal: 747 is the entrance; its exit half sits key 54 units above (below if negative).
  // 749 is the exit's own id (no action). gdsolver: GD moves the body to (its own x, portal y + offset).
  // its box: 25 x 90 (gdsolver, a custom level's turned 747) with its centre 12 right of the object (OpenGD's offset). The
  // user's hitbox-on Deadlocked practice run (GD claude-rec 2026-11-24_00-33-07.mkv, 196.33 s) shows the ship out of the
  // teleport at 20887 ~10 units further right than a centred 25 x 75 box gave, clear of spike 421 the sim killed it on;
  // with the offset Deadlocked is beaten (2026-11-25), and no gdsolver plan gets less far.
  def(747, { name: "teleport portal", kind: "teleport", color: "#38c8ff", hit: { w: 25, h: 90, ox: 12 }, sure: false });
  // 2.2's teleport portal with a target (2902; key 51 = the target group, usually its exit 2064; knowledge/teleport_keys.md):
  // the player goes to the target object's place, x AND y. Hitbox taken from 747 (UNCHECKED); the exit 2064 is decoration.
  def(2902, { name: "teleport portal (to a target)", kind: "teleport", color: "#38c8ff", hit: { w: 25, h: 90, ox: 12 }, sure: false });
  def(749, { name: "teleport exit", kind: "decoration", sure: false });
  // the toggle orb: an orb that moves nothing and toggles / spawns group 51 (lib/physics.js readTriggers "ring"); box as the
  // other orbs (UNCHECKED in GD)
  // the teleport orb (3027, GD 2.2): a press while touching it puts the player on group 51's object (as the 3022 trigger and
  // the 2902 portal, with their options 354 / 345 / 346), speed kept, no jump. 2026-12-10, the rated ladder: oSiriS
  // (147921736) needs one at x 1875 (y 105 -> 255, into a gravity portal no jump reaches). No target = nothing happens.
  // Box as the other orbs, speed kept and no jump: UNCHECKED in GD. GDLM_TPORB=0 = an orb that does nothing (the old sim
  // had it as an unknown object)
  def(3027, { name: "teleport orb", kind: "orb", act: "tport", color: "#38c8ff", hit: { w: 36, h: 36 }, sure: false });
  def(1594, { name: "toggle orb", kind: "orb", act: "toggle", color: "#e8e4ff", hit: { w: 36, h: 36 }, sure: false });
  // 1327 / 1328 are NOT coins: OpenGD has them as 8x8 / 8x15 hazards and the official levels place
  // them small, scaled and off-grid, often with No Touch (style session, 2026-11-22). sure:false.
  def([1327, 1328], { name: "small hazard", kind: "hazard", shape: "box", hit: { w: 8, h: 8 }, sure: false });
  T[1328].hit = { w: 8, h: 15 };
  // GD 2.2's hitbox objects: the damage square / circle (editor icons edit_eDamageSquare / edit_eDamageCircle), invisible
  // killers sized by their scale (128 / 129). 3610 kills in GD: Remember dies on one hands-off (probe 2026-12-08, LABS.md
  // "rated ladder starts"); in 30 of the 57 rated-ladder levels. The 30 x 30 square and radius 15 are guesses.
  // GDLM_DAMAGESQ=0 = off (to make test routes that ignore them for a GD run).
  const dsq = (typeof process === "undefined" || !process.env || process.env.GDLM_DAMAGESQ !== "0") ? "hazard" : "deco";
  def(3610, { name: "damage square", kind: dsq, shape: "box", hit: { w: 30, h: 30 }, sure: false });
  def(3611, { name: "damage circle", kind: dsq, shape: "saw", r: 15, hit: { w: 30, h: 30 }, sure: false });
  // heart, potion, skull: collectibles beside the key 1275 and the small coin 1614 (the import made them hazards)
  def([1587, 1589, 1598], { name: "collectible", kind: "special", color: "#ffe000", sure: false });
  def([142, 1329, 1275, 1584, 1614], { name: "coin / key", kind: "special", color: "#ffe000", sure: false });
  // 142 = the main levels' secret coin: a box to collect by touch (lib/physics.js s.coins). 40 x 40 is OpenGD's size for
  // the user coin 1329, taken for both: UNCHECKED in the game (PHYSICS.md "Coins").
  T[142].hit = { w: 40, h: 40 }; T[142].coin = true;
  // the user coin 1329 too (2026-11-30, HouseAdventure's 3 coins): the same box, collected the same way; UNCHECKED in GD
  T[1329].hit = { w: 40, h: 40 }; T[1329].coin = true;
  // The editor's lettered helper blocks (D 1755, J 1813, S 1829, H 1859): OpenGD gives them type 40,
  // GameObjectType "Special" (Geode's enum), not solid or hazard, and they are invisible in play. They
  // never kill; the import's hitbox-means-hazard
  // rule had made them 30x30 killers (Fingerdash has 36, Dash 22). sure:false (what each letter does
  // to other objects is not simulated).
  // D and H are modifiers the player touches, like J (1813) below (GD Creator School: D "let the player safely touch
  // blocks when in the wave gamemode", H "touch the underside of blocks in the Cube/Robot/Spider gamemodes"); simulated
  // as armed counters (lib/physics.js dArm / hArm), UNCHECKED in the game. S (1829) stops a dash: simulated since 2026-12-12 (below).
  // S (1829) stops a dash (PlayerObject 2.2081: touching 1829 while dashing -> stopDashing). Fingerdash in GD (probe play
  // 2026-12-12, step 2088): the dash ends as the cube's 30-unit box meets the S block's (the 4 S blocks at x 2741).
  // GDLM_SBLOCK=old = scenery, as before
  def(1829, (typeof process !== "undefined" && process.env && process.env.GDLM_SBLOCK === "old") ? { name: "letter block S", kind: "decoration", sure: false }
    : { name: "S block (stops a dash)", kind: "modifier", mod: "stopDash", hit: { w: 30, h: 30 }, sure: true });
  // GD 2.2's outline spikes gdh_spike_01..04 (2026-12-12, the rated ladder's object check, tools/levelcheck.js): neither
  // OpenGD's 2.1 table nor GD 2.2's own decoration list (objects_gd22.js) has them, so they fell through to decoration.
  // GD's sheet draws them as white triangle outlines, 30 / 20 / 15 / 10 units square (GJ_GameSheet02.plist); CHAOTIC
  // has 1752, apokalipszis 392, Artificial level 60. Hitboxes GUESSED from the spike (8: 6 x 12 in a 30 box) scaled to each
  // sprite. UNCHECKED in the game: a lab station (LABS.md) should confirm they kill and their box.
  def(3034, { name: "outline spike", kind: "hazard", shape: "spike", hit: { w: 6, h: 12 }, sure: false });
  def(3035, { name: "outline spike 2/3", kind: "hazard", shape: "spike", hit: { w: 4, h: 8 }, sure: false });
  def(3036, { name: "outline spike 1/2", kind: "hazard", shape: "spike", hit: { w: 3, h: 6 }, sure: false });
  def(3037, { name: "outline spike 1/3", kind: "hazard", shape: "spike", hit: { w: 4, h: 4 }, sure: false });   // w MEASURED 2.8-5.4 (GDLM options lab, probe 2026-12-12: died at x 2518.6, one tick before a 2-wide box); h guessed
  def(1755, { name: "D block (wave touches blocks safely)", kind: "modifier", mod: "waveSafe", hit: { w: 30, h: 30 }, sure: false });
  // FORCE BLOCK (2069, GD 2.2; PlayerObject::collidedWithObject: touching it adds calculateForceToTarget() -- key 149 force
  // along (90 - rotation) degrees, flipY reverses -- to the player once a tick per force ID 530). Where GD spends the vector
  // is not in the decompile; the sim adds it to vy scaled like gravity (FITTED on GLUNGUS probe attempt 2655: force 2 in
  // ball = +0.270 a tick). GDLM_FORCEBLOCK=0 = ignored, as before. Its x part (platformer / sideways) is left out.
  def(3645, { name: "round force block", kind: "modifier", mod: "force", round: true, hit: { w: 30, h: 30 }, sure: false });   // a circle; its push is a fit on one pass (lib/physics.js)
  def(2069, { name: "force block", kind: "modifier", mod: "force", hit: { w: 30, h: 30 }, sure: false });
  def(1859, { name: "H block (head hits safe)", kind: "modifier", mod: "headSafe", hit: { w: 30, h: 30 }, sure: false });
  // GD 2.2's gameplay modifiers (gdsolver, from GJBaseGameLayer::collisionCheckObjects in GD's disassembly): touching one
  // arms a per-player counter (set to 2, counted down every tick). 2866 "flip on head hit": a head that reaches a solid
  // flips gravity and the player stands on that ceiling (PlayerObject::didHitHead); 1813 "no auto jump" (the J block):
  // with it armed too, that flip also drops the held button (no jump off the ceiling until released). Dash has one of
  // each, locked to the player at block 124 (PHYSICS.md "Gameplay modifiers"). Invisible, never kill.
  def(2866, { name: "flip on head hit", kind: "modifier", mod: "flipHead", hit: { w: 30, h: 30 }, sure: true });
  def(1813, { name: "no auto jump", kind: "modifier", mod: "noAutoJump", hit: { w: 30, h: 30 }, sure: true });

  // Our own entries first; then the extra table (GD 2.1 object data): solid / hazard with its
  // hitbox (saws are circles), trigger. Ids in neither have no hitbox: decoration.
  // Block-outline, plank and outline pieces that OpenGD's object table gives GameObjectType 0 (solid,
  // the type of block 1 and slab 40; spikes are 2, decoration 7) but no entry in its solids list, so
  // tools/import_opengd.js's rule (a hitbox that is not solid is a hazard) made them hazards. Two of the
  // groups (661-664, 1903-1905) were already shown solid by real-game plans; Deadlocked's ball lanes
  // run on 1202 (30x3). Found 2026-11-23 from lib/objects_art.js's type column; sure:false (not seen
  // in the user's game).
  const SOLID0 = [661, 662, 663, 664, 1154, 1155, 1156, 1157, 1202, 1203, 1204, 1208, 1209, 1210, 1220, 1221,
    1222, 1226, 1227, 1260, 1262, 1264, 1340, 1343, 1561, 1562, 1563, 1564, 1565, 1566, 1567, 1568, 1569,
    1903, 1904, 1905, 1910, 1911]; // 1911 plank_01_small, the half slab beside 1903 (Nullspace, 2026-12-25)
  function info(id) {
    if (T[id]) return T[id];
    if (SOLID0.includes(id) && X[id]) { const e = X[id];
      return T[id] = { id, name: "outline block " + id, kind: "solid", hit: { w: e[1], h: e[2], ox: e[3], oy: e[4] }, sure: false, extra: true }; }
    // GD 2.2's own list of decoration ids beats the 2.1-era table (lib/objects_gd22.js)
    if (DECO.some(r => id >= r[0] && id <= r[1])) return T[id] = { id, name: "decoration " + id, kind: "decoration", sure: true };
    const e = X[id];
    if (!e) return { id, name: "decoration " + id, kind: "decoration", sure: true };
    if (e[0] === "trigger") return T[id] = { id, name: "trigger " + id, kind: "trigger", sure: true };
    const d = { id, name: (e[0] === "solid" ? "block " : e[5] ? "saw " : "hazard ") + id, kind: e[0], sure: true, extra: true };
    if (e[5]) { d.r = e[5]; d.hit = { w: 2 * e[5], h: 2 * e[5] }; d.shape = "saw"; }
    else d.hit = { w: e[1], h: e[2], ox: e[3], oy: e[4] };
    if (e[0] === "hazard" && !e[5]) d.shape = "box";
    return T[id] = d;
  }

  function quarter(o) { return ((Math.round((o.rot || 0) / 90) % 4) + 4) % 4; } // clockwise quarter turns

  // World-space hitbox of an object: quarter turns exactly; other angles as a turned box (obb).
  function scaleOf(o) {
    const p = o.props || {}, k = +p["32"] || 1;
    return [+p["128"] || k, +p["129"] || k];
  }
  // GD looks at the whole degrees only: a spike at -0.68 degrees is an upright box, met by the player's upright box (151035232 in GD, tick 13401,
  // to the thousandth of a unit). GDLM_INTROT=0 = turned by any fraction
  const INTROT = !(typeof process !== "undefined" && process.env && process.env.GDLM_INTROT === "0");
  function hitbox(o) {
    const d = info(o.id);
    if (!d.hit) return null;
    // the box grows with the object's scale (gdsolver: GD's getObjectRect carries it); 2.2 writes
    // scaleX/scaleY as keys 128/129, older levels one scale as key 32
    const [sx, sy] = scaleOf(o);
    let w = d.hit.w * sx, h = d.hit.h * sy, ox = (d.hit.ox || 0) * sx, oy = (d.hit.oy || 0) * sy;
    if (o.flipX) ox = -ox;
    if (o.flipY) oy = -oy;
    const rot = o.rot || 0;
    if ((INTROT ? Math.trunc(rot) : rot) % 90) {
      // turned off the grid: the turned box itself (obb: centre, half sizes, its x axis), and the
      // box around it for the broad tests. Rotation is clockwise, y up.
      const t = rot * Math.PI / 180, c = Math.cos(t), sn = -Math.sin(t);
      const cx = o.x + ox * c - oy * sn, cy = o.y + ox * sn + oy * c;
      const ex = Math.abs(c) * w / 2 + Math.abs(sn) * h / 2, ey = Math.abs(sn) * w / 2 + Math.abs(c) * h / 2;
      return { x0: cx - ex, x1: cx + ex, y0: cy - ey, y1: cy + ey, obb: { cx, cy, hw: w / 2, hh: h / 2, c, s: sn } };
    }
    const q = quarter(o);
    for (let i = 0; i < q; i++) { const t = ox; ox = oy; oy = -t; const s = w; w = h; h = s; }
    return { x0: o.x + ox - w / 2, x1: o.x + ox + w / 2, y0: o.y + oy - h / 2, y1: o.y + oy + h / 2 };
  }

  Object.assign(GD, { OBJECTS: T, objInfo: info, hitbox, quarter, scaleOf });
})(typeof module !== "undefined" ? module.exports : (window.GD = window.GD || {}));
